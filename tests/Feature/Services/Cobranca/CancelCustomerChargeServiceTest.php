<?php

use App\Enums\Cobranca\ChargeCancelMode;
use App\Models\Alert\OperationalAlert;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Fatura\ConcessionaireBill;
use App\Models\Pagamento\PaymentSlip;
use App\Models\Users\User;
use App\Services\Automation\GenerateChargeReminderAlertService;
use App\Services\Cobranca\CancelCustomerChargeService;
use App\Services\Cobranca\GenerateCustomerChargeFromBillService;
use Illuminate\Support\Facades\Http;

describe('CancelCustomerChargeService', function () {

    beforeEach(function () {
        $this->service = app(CancelCustomerChargeService::class);
        $this->admin = User::factory()->admin()->create();
        $this->actingAs($this->admin);
    });

    it('cancels an open charge', function () {
        $charge = CustomerCharge::factory()->create(['status' => 'open']);

        $updated = $this->service->handle($charge, 'Cliente pediu cancelamento');

        expect($updated->status)->toBe('cancelled')
            ->and($updated->cancelled_at)->not->toBeNull()
            ->and($updated->notes)->toContain('Cliente pediu cancelamento');
    });

    it('resolves pending reminder alerts of the cancelled charge', function () {
        $charge = CustomerCharge::factory()->create(['status' => 'overdue']);
        app(GenerateChargeReminderAlertService::class)->handle($charge, 'overdue');

        $this->service->handle($charge);

        expect(OperationalAlert::where('type', 'charge_overdue_reminder')->first()->status->value)->toBe('resolved');
    });

    it('cancels the active payment slips at the provider along with the charge', function () {
        Http::fake([
            'mp.test/v1/orders/inv-1/cancel' => Http::response(mpOrder('inv-1', 'canceled'), 200),
        ]);

        $charge = CustomerCharge::factory()->create(['status' => 'open']);
        $slip = PaymentSlip::factory()->create([
            'customer_charge_id' => $charge->id,
            'payment_provider_account_id' => mercadoPagoAccount()->id,
            'provider_payment_id' => 'inv-1',
            'status' => 'generated',
        ]);

        $this->service->handle($charge);

        expect($slip->fresh()->status)->toBe('cancelled')
            ->and($slip->fresh()->provider_status)->toBe('canceled');
        Http::assertSent(fn ($request) => $request->method() === 'POST' && str_ends_with($request->url(), '/v1/orders/inv-1/cancel'));
    });

    it('keeps the charge active when the provider refuses to cancel a still payable slip', function () {
        Http::fake([
            'mp.test/v1/orders/inv-2/cancel' => Http::response(['error' => 'unavailable'], 503),
            'mp.test/v1/orders/inv-2' => Http::response(mpOrder('inv-2', 'action_required'), 200),
        ]);

        $charge = CustomerCharge::factory()->create(['status' => 'open']);
        $slip = PaymentSlip::factory()->create([
            'customer_charge_id' => $charge->id,
            'payment_provider_account_id' => mercadoPagoAccount()->id,
            'provider_payment_id' => 'inv-2',
            'status' => 'generated',
        ]);

        expect(fn () => $this->service->handle($charge))
            ->toThrow(InvalidArgumentException::class, 'Não foi possível cancelar o pagamento no provider.');

        expect($charge->refresh()->status)->toBe('open')
            ->and($slip->refresh()->status)->toBe('generated');
    });

    it('cancels locally a slip that never reached the provider', function () {
        $charge = CustomerCharge::factory()->create(['status' => 'open']);
        $slip = PaymentSlip::factory()->create([
            'customer_charge_id' => $charge->id,
            'provider_payment_id' => null,
            'status' => 'pending',
        ]);

        $this->service->handle($charge);

        expect($slip->fresh()->status)->toBe('cancelled')
            ->and($charge->refresh()->status)->toBe('cancelled');
    });

    it('does not touch a payment slip that is already paid', function () {
        $charge = CustomerCharge::factory()->create(['status' => 'open']);
        $slip = PaymentSlip::factory()->paid()->create(['customer_charge_id' => $charge->id]);

        // Cobrança com slip pago não deveria, na prática, chegar aqui — mas o service
        // não deve tocar num slip já pago mesmo que a charge seja cancelada de qualquer forma.
        $this->service->handle($charge);

        expect($slip->fresh()->status)->toBe('paid');
    });

    it('throws when the charge is already paid', function () {
        $charge = CustomerCharge::factory()->paid()->create();

        expect(fn () => $this->service->handle($charge))
            ->toThrow(InvalidArgumentException::class, 'Não é possível cancelar uma cobrança já paga.');
    });

    it('throws when the charge is already cancelled', function () {
        $charge = CustomerCharge::factory()->cancelled()->create();

        expect(fn () => $this->service->handle($charge))
            ->toThrow(InvalidArgumentException::class, 'Esta cobrança já está cancelada.');
    });

    it('logs a history entry with the reason', function () {
        $charge = CustomerCharge::factory()->create(['status' => 'open']);
        $this->service->handle($charge, 'Duplicidade');

        $this->assertDatabaseHas('customer_charge_histories', [
            'customer_charge_id' => $charge->id,
            'user_id' => $this->admin->id,
            'action' => 'cancelled',
            'description' => "Cobrança cancelada. Motivo: Duplicidade Fatura #{$charge->concessionaire_bill_id} liberada para correção.",
        ]);
    });

    it('logs a generic history entry when no reason is given', function () {
        $charge = CustomerCharge::factory()->create(['status' => 'open']);
        $this->service->handle($charge);

        $this->assertDatabaseHas('customer_charge_histories', [
            'customer_charge_id' => $charge->id,
            'action' => 'cancelled',
            'description' => "Cobrança cancelada. Fatura #{$charge->concessionaire_bill_id} liberada para correção.",
        ]);
    });

    it('reissues a new charge from the bill right away', function () {
        $bill = ConcessionaireBill::factory()->create([
            'review_status' => 'approved',
            'injected_consumption_amount' => 200,
            'injected_consumption_discount_percent' => 10,
            'vencimento' => now()->addDays(10)->toDateString(),
        ]);
        $charge = CustomerCharge::factory()->create(['status' => 'open', 'concessionaire_bill_id' => $bill->id]);

        $new = $this->service->handle($charge, 'Valor errado', ChargeCancelMode::Reissue);

        expect($new->id)->not->toBe($charge->id)
            ->and($new->status)->toBe('open')
            ->and((float) $new->final_amount)->toBe(180.0)
            ->and($charge->refresh()->status)->toBe('cancelled');
    });

    it('frees the bill for correction without reissuing', function () {
        $bill = ConcessionaireBill::factory()->create(['review_status' => 'approved']);
        $charge = CustomerCharge::factory()->create(['status' => 'open', 'concessionaire_bill_id' => $bill->id]);

        $result = $this->service->handle($charge, 'Fatura com consumo errado');

        expect($result->id)->toBe($charge->id)
            ->and($bill->refresh()->charges()->count())->toBe(1)
            ->and($bill->isChargeWaived())->toBeFalse()
            ->and($bill->customerCharge()->exists())->toBeFalse();
    });

    it('marks the bill as not to be charged and undoes it when the charge is generated again', function () {
        $bill = ConcessionaireBill::factory()->create([
            'review_status' => 'approved',
            'injected_consumption_amount' => 200,
            'vencimento' => now()->addDays(10)->toDateString(),
        ]);
        $charge = CustomerCharge::factory()->create(['status' => 'open', 'concessionaire_bill_id' => $bill->id]);

        $this->service->handle($charge, 'Acordo comercial', ChargeCancelMode::Waive);

        expect($bill->refresh()->isChargeWaived())->toBeTrue()
            ->and($bill->charge_waived_by_user_id)->toBe($this->admin->id)
            ->and($charge->refresh()->histories()->first()->description)->toContain('não ser cobrada');

        app(GenerateCustomerChargeFromBillService::class)->handle($bill);

        expect($bill->refresh()->isChargeWaived())->toBeFalse();
    });

    it('accepts the cancel mode from the request and stays on the board', function () {
        $bill = ConcessionaireBill::factory()->create(['review_status' => 'approved']);
        $charge = CustomerCharge::factory()->create(['status' => 'open', 'concessionaire_bill_id' => $bill->id]);

        $this->from(route('admin.financeiro.cobrancas.quadro'))
            ->post(route('admin.financeiro.cobrancas.cancel', $charge), ['reason' => 'Sem uso', 'mode' => 'waive', 'stay' => true])
            ->assertRedirect(route('admin.financeiro.cobrancas.quadro'));

        expect($bill->refresh()->isChargeWaived())->toBeTrue();
    });
});
