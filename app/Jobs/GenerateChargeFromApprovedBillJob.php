<?php

namespace App\Jobs;

use App\Models\Fatura\ConcessionaireBill;
use App\Services\Cobranca\GenerateCustomerChargeFromBillService;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use InvalidArgumentException;

// Único por fatura: com o worker parado, a rotina horária empilhava um job por hora para
// a mesma fatura.
class GenerateChargeFromApprovedBillJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $uniqueFor = 3600;

    public function __construct(
        public readonly int $billId,
    ) {}

    public function uniqueId(): string
    {
        return (string) $this->billId;
    }

    public function handle(GenerateCustomerChargeFromBillService $service): void
    {
        $bill = ConcessionaireBill::query()->find($this->billId);

        if (! $bill || $bill->review_status !== 'approved' || $bill->isChargeWaived() || $bill->charges()->exists()) {
            return;
        }

        try {
            $service->handle($bill);
        } catch (InvalidArgumentException) {
            // A aprovação gerou a cobrança enquanto o job esperava na fila.
        }
    }
}
