<?php

use App\Jobs\SyncPaymentStatusJob;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Pagamento\PaymentSlip;
use App\Services\Automation\PaymentAutomationService;
use Illuminate\Support\Facades\Queue;

describe('Intervalo de sincronização com o Mercado Pago', function () {

    function syncedSlip(array $attributes): PaymentSlip
    {
        return PaymentSlip::factory()->create([
            'customer_charge_id' => CustomerCharge::factory()->create(['status' => 'open'])->id,
            'status' => 'generated',
            ...$attributes,
        ]);
    }

    it('syncs recent slips every run and older ones once an hour', function () {
        Queue::fake();

        $recent = syncedSlip(['generated_at' => now()->subHours(2), 'last_synced_at' => now()->subMinutes(5)]);
        $neverSynced = syncedSlip(['generated_at' => now()->subDays(3), 'last_synced_at' => null]);
        $due = syncedSlip(['generated_at' => now()->subDays(3), 'last_synced_at' => now()->subMinutes(61)]);
        syncedSlip(['generated_at' => now()->subDays(3), 'last_synced_at' => now()->subMinutes(20)]);

        app(PaymentAutomationService::class)->syncPendingPayments();

        $pushed = collect(Queue::pushed(SyncPaymentStatusJob::class))->map(fn ($job) => $job->paymentId)->sort()->values()->all();

        expect($pushed)->toBe(collect([$recent->id, $neverSynced->id, $due->id])->sort()->values()->all());
    });

    it('checks a recently expired slip only every six hours', function () {
        Queue::fake();

        $due = syncedSlip(['status' => 'expired', 'due_date' => now()->subDays(2), 'last_synced_at' => now()->subHours(7)]);
        syncedSlip(['status' => 'expired', 'due_date' => now()->subDays(2), 'last_synced_at' => now()->subHours(2)]);

        app(PaymentAutomationService::class)->syncPendingPayments();

        Queue::assertPushed(SyncPaymentStatusJob::class, 1);
        Queue::assertPushed(SyncPaymentStatusJob::class, fn ($job) => $job->paymentId === $due->id);
    });
});
