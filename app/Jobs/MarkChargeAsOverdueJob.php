<?php

namespace App\Jobs;

use App\Models\Cobranca\CustomerCharge;
use App\Models\Cobranca\CustomerChargeHistory;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class MarkChargeAsOverdueJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    // A rotina redespacha a cada 10 minutos: com o worker atrasado, a fila acumulava o
    // mesmo job várias vezes.
    public int $uniqueFor = 540;

    public function __construct(
        public readonly int $chargeId,
    ) {}

    public function uniqueId(): string
    {
        return (string) $this->chargeId;
    }

    public function handle(): void
    {
        $charge = CustomerCharge::query()->find($this->chargeId);

        if (! $charge) {
            return;
        }

        if (! $charge->canBeMarkedAsOverdue()) {
            return;
        }

        // Só vence no dia seguinte ao vencimento: o cliente pode pagar até o fim do dia.
        if (! $charge->due_date || ! $charge->due_date->lt(today())) {
            return;
        }

        $charge->update([
            'status' => 'overdue',
        ]);

        CustomerChargeHistory::log($charge->fresh(), 'marked_overdue', 'Marcada automaticamente como atrasada (vencimento ultrapassado).');
    }
}
