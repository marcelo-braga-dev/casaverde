<?php

use App\Models\Cobranca\CustomerCharge;
use App\Models\Pagamento\PaymentSlip;
use App\Models\Users\User;
use App\Services\Cobranca\AddCustomerChargeAdjustmentService;
use Illuminate\Support\Facades\Http;

describe('AddCustomerChargeAdjustmentService', function () {

    beforeEach(function () {
        $this->actingAs(User::factory()->admin()->create());
    });

    it('recalculates the charge and reissues the active slip with the new amount', function () {
        Http::fake([
            'mp.test/v1/orders/inv-old/cancel' => Http::response(mpOrder('inv-old', 'canceled'), 200),
            'mp.test/v1/orders' => Http::response(mpOrder('inv-new', 'action_required'), 201),
        ]);

        $account = mercadoPagoAccount();
        $charge = CustomerCharge::factory()->create([
            'status' => 'open',
            'original_amount' => 300,
            'discount_amount' => 0,
            'final_amount' => 300,
        ]);
        $oldSlip = PaymentSlip::factory()->create([
            'customer_charge_id' => $charge->id,
            'payment_provider_account_id' => $account->id,
            'provider_payment_id' => 'inv-old',
            'amount' => 300,
            'status' => 'generated',
        ]);

        $result = app(AddCustomerChargeAdjustmentService::class)
            ->handle($charge, ['type' => 'discount', 'amount' => 50, 'description' => 'Acordo'], auth()->id());

        $newSlip = $charge->paymentSlips()->where('status', 'generated')->sole();

        expect((float) $result->final_amount)->toBe(250.0)
            ->and($oldSlip->fresh()->status)->toBe('cancelled')
            ->and((float) $newSlip->amount)->toBe(250.0);
    });

    it('just recalculates when there is no active slip', function () {
        $charge = CustomerCharge::factory()->create([
            'status' => 'open',
            'original_amount' => 300,
            'discount_amount' => 0,
            'final_amount' => 300,
        ]);

        $result = app(AddCustomerChargeAdjustmentService::class)
            ->handle($charge, ['type' => 'addition', 'amount' => 20], auth()->id());

        expect((float) $result->final_amount)->toBe(320.0)
            ->and($charge->paymentSlips()->count())->toBe(0);
    });

    it('refuses to adjust a paid or cancelled charge', function (string $status) {
        $charge = CustomerCharge::factory()->create(['status' => $status, 'original_amount' => 300, 'final_amount' => 300]);

        expect(fn () => app(AddCustomerChargeAdjustmentService::class)
            ->handle($charge, ['type' => 'addition', 'amount' => 10], auth()->id()))
            ->toThrow(InvalidArgumentException::class);

        expect((float) $charge->refresh()->final_amount)->toBe(300.0)
            ->and($charge->adjustments()->count())->toBe(0);
    })->with(['paid', 'cancelled']);

    it('refuses a discount that zeroes an open charge', function () {
        $charge = CustomerCharge::factory()->create(['status' => 'open', 'original_amount' => 100, 'discount_amount' => 0, 'final_amount' => 100]);

        expect(fn () => app(AddCustomerChargeAdjustmentService::class)
            ->handle($charge, ['type' => 'discount', 'amount' => 100], auth()->id()))
            ->toThrow(InvalidArgumentException::class, 'cancele a cobrança');
    });

    it('records the adjustment in the charge history', function () {
        $charge = CustomerCharge::factory()->create(['status' => 'draft', 'original_amount' => 200, 'discount_amount' => 0, 'final_amount' => 200]);

        app(AddCustomerChargeAdjustmentService::class)
            ->handle($charge, ['type' => 'addition', 'amount' => 15.5, 'description' => 'Multa'], auth()->id());

        $history = $charge->histories()->first();

        expect($history->action)->toBe('addition_added')
            ->and($history->description)->toContain('R$ 15,50')
            ->and($history->description)->toContain('R$ 215,50');
    });
});
