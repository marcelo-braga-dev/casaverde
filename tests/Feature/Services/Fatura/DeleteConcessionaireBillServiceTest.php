<?php

use App\Models\Alert\OperationalAlert;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Fatura\ConcessionaireBill;
use App\Models\Fatura\ImportedConcessionaireEmail;
use App\Models\Importacao\ClientEmailImportSetting;
use App\Models\Pagamento\PaymentSlip;
use App\Models\Users\User;
use App\Services\Fatura\DeleteConcessionaireBillService;
use Illuminate\Support\Facades\Http;

describe('DeleteConcessionaireBillService', function () {

    beforeEach(function () {
        $this->service = app(DeleteConcessionaireBillService::class);
    });

    it('deletes the bill, its operational alerts and its import history', function () {
        $bill = ConcessionaireBill::factory()->create();

        $user = User::factory()->admin()->create();

        $setting = ClientEmailImportSetting::create([
            'client_profile_id' => $bill->client_profile_id,
            'user_id' => $user->id,
            'imap_host' => 'imap.example.com',
            'imap_email' => 'import@example.com',
            'imap_password' => 'secret',
        ]);

        $importedEmail = ImportedConcessionaireEmail::create([
            'client_profile_id' => $bill->client_profile_id,
            'client_email_import_setting_id' => $setting->id,
            'concessionaire_bill_id' => $bill->id,
            'attachment_name' => 'fatura.pdf',
            'attachment_hash' => hash('sha256', 'fatura'),
            'status' => 'success',
        ]);

        $alert = OperationalAlert::create([
            'alertable_type' => ConcessionaireBill::class,
            'alertable_id' => $bill->id,
            'module' => 'fatura',
            'type' => 'bill_review',
            'severity' => 'warning',
            'status' => 'open',
            'title' => 'Fatura pendente de revisão',
            'message' => 'Fatura aguardando revisão.',
        ]);

        $this->service->handle($bill);

        expect(ConcessionaireBill::find($bill->id))->toBeNull()
            ->and(ImportedConcessionaireEmail::find($importedEmail->id))->toBeNull()
            ->and(OperationalAlert::find($alert->id))->toBeNull();
    });

    it('allows the same attachment to be imported again after the bill is deleted', function () {
        $bill = ConcessionaireBill::factory()->create();

        $user = User::factory()->admin()->create();

        $setting = ClientEmailImportSetting::create([
            'client_profile_id' => $bill->client_profile_id,
            'user_id' => $user->id,
            'imap_host' => 'imap.example.com',
            'imap_email' => 'import@example.com',
            'imap_password' => 'secret',
        ]);

        $attachmentHash = hash('sha256', 'fatura');

        ImportedConcessionaireEmail::create([
            'client_profile_id' => $bill->client_profile_id,
            'client_email_import_setting_id' => $setting->id,
            'concessionaire_bill_id' => $bill->id,
            'attachment_name' => 'fatura.pdf',
            'attachment_hash' => $attachmentHash,
            'status' => 'success',
        ]);

        $this->service->handle($bill);

        $alreadyImported = ImportedConcessionaireEmail::query()
            ->where('client_profile_id', $bill->client_profile_id)
            ->where('attachment_hash', $attachmentHash)
            ->exists();

        expect($alreadyImported)->toBeFalse();
    });

    it('cancels the active slip at the provider before deleting the bill', function () {
        Http::fake([
            'mp.test/v1/orders/ord-1/cancel' => Http::response(mpOrder('ord-1', 'canceled'), 200),
        ]);

        $bill = ConcessionaireBill::factory()->create(['review_status' => 'approved']);
        $charge = CustomerCharge::factory()->create(['concessionaire_bill_id' => $bill->id, 'status' => 'open']);
        PaymentSlip::factory()->create([
            'customer_charge_id' => $charge->id,
            'payment_provider_account_id' => mercadoPagoAccount()->id,
            'provider_payment_id' => 'ord-1',
            'status' => 'generated',
        ]);

        $this->service->handle($bill);

        Http::assertSent(fn ($request) => str_contains($request->url(), 'orders/ord-1/cancel'));
        expect(ConcessionaireBill::find($bill->id))->toBeNull();
    });

    it('keeps the bill when the provider refuses to cancel the active slip', function () {
        Http::fake([
            'mp.test/v1/orders/ord-2/cancel' => Http::response(['message' => 'erro'], 400),
            'mp.test/v1/orders/ord-2' => Http::response(mpOrder('ord-2', 'action_required'), 200),
        ]);

        $bill = ConcessionaireBill::factory()->create(['review_status' => 'approved']);
        $charge = CustomerCharge::factory()->create(['concessionaire_bill_id' => $bill->id, 'status' => 'open']);
        PaymentSlip::factory()->create([
            'customer_charge_id' => $charge->id,
            'payment_provider_account_id' => mercadoPagoAccount()->id,
            'provider_payment_id' => 'ord-2',
            'status' => 'generated',
        ]);

        expect(fn () => $this->service->handle($bill))->toThrow(RuntimeException::class);
        expect(ConcessionaireBill::find($bill->id))->not->toBeNull();
    });
});
