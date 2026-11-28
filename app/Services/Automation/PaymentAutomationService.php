<?php

namespace App\Services\Automation;

use App\Jobs\MarkChargeAsOverdueJob;
use App\Jobs\SyncPaymentStatusJob;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Pagamento\PaymentSlip;
use App\Services\Pagamento\ExpirePaymentSlipService;

class PaymentAutomationService
{
    // Boleto pago no dia do vencimento leva até 3 dias úteis para compensar; o slip
    // vencido segue sendo sincronizado por esse período para não perder o pagamento.
    private const EXPIRED_SYNC_GRACE_DAYS = 10;

    public function __construct(
        private readonly ExpirePaymentSlipService $expirePaymentSlipService,
    ) {}

    public function markOverdueCharges(): void
    {
        CustomerCharge::query()
            ->where('status', 'open')
            ->whereDate('due_date', '<', now())
            ->chunkById(100, function ($charges) {
                foreach ($charges as $charge) {
                    MarkChargeAsOverdueJob::dispatch($charge->id);
                }
            });
    }

    // O webhook é o caminho principal da baixa; o sync é a rede de segurança. Consultar todo
    // slip ativo a cada 5 minutos não escalava (centenas de chamadas por rodada, HTTP 429), então
    // o intervalo cresce com a idade: recém-emitido a cada rodada, depois de hora em hora, e o
    // vencido (que só muda se um pagamento compensar) a cada 6 horas.
    private const RECENT_SLIP_HOURS = 24;

    private const ACTIVE_SYNC_INTERVAL_MINUTES = 60;

    private const EXPIRED_SYNC_INTERVAL_HOURS = 6;

    public function syncPendingPayments(): void
    {
        PaymentSlip::query()
            ->where(function ($query) {
                $query->where(fn ($active) => $active->active()->where(fn ($due) => $due
                    ->whereNull('last_synced_at')
                    ->orWhere('generated_at', '>=', now()->subHours(self::RECENT_SLIP_HOURS))
                    ->orWhere('last_synced_at', '<=', now()->subMinutes(self::ACTIVE_SYNC_INTERVAL_MINUTES))))
                    ->orWhere(fn ($q) => $q
                        ->where('status', 'expired')
                        ->whereDate('due_date', '>=', now()->subDays(self::EXPIRED_SYNC_GRACE_DAYS))
                        ->where(fn ($due) => $due
                            ->whereNull('last_synced_at')
                            ->orWhere('last_synced_at', '<=', now()->subHours(self::EXPIRED_SYNC_INTERVAL_HOURS)))
                        // Cobrança cancelada não recebe mais: consultar só gastava cota do MP (HTTP 429).
                        ->whereHas('charge', fn ($charge) => $charge->where('status', '!=', 'cancelled')));
            })
            ->chunkById(100, function ($payments) {
                foreach ($payments as $payment) {
                    SyncPaymentStatusJob::dispatch($payment->id);
                }
            });
    }

    public function expireOverdueSlips(): int
    {
        $expired = 0;

        // A data efetiva vem do código de barras, então o filtro é feito em PHP.
        PaymentSlip::query()
            ->with('charge')
            ->active()
            ->chunkById(100, function ($slips) use (&$expired) {
                foreach ($slips as $slip) {
                    if ($slip->effectiveDueDate()?->lt(today())) {
                        $this->expirePaymentSlipService->handle($slip);
                        $expired++;
                    }
                }
            });

        return $expired;
    }
}
