<?php

namespace App\Services\Automation;

use App\Jobs\GenerateChargeFromApprovedBillJob;
use App\Models\Fatura\ConcessionaireBill;

class ChargeAutomationService
{
    public function generateMissingCharges(): void
    {
        ConcessionaireBill::query()
            ->where('review_status', 'approved')
            // Rede de segurança só para fatura que nunca gerou cobrança (falha na aprovação).
            // Cobrança cancelada é decisão humana: reemitir, corrigir ou não cobrar (ChargeCancelMode).
            ->doesntHave('charges')
            ->whereNull('charge_waived_at')
            ->chunkById(100, function ($bills) {
                foreach ($bills as $bill) {
                    GenerateChargeFromApprovedBillJob::dispatch($bill->id);
                }
            });
    }
}
