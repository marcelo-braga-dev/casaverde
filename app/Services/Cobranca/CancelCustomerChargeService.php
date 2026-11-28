<?php

namespace App\Services\Cobranca;

use App\Enums\Cobranca\ChargeCancelMode;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Cobranca\CustomerChargeHistory;
use App\Services\Automation\GenerateChargeReminderAlertService;
use App\Services\Pagamento\CancelPaymentSlipService;
use App\Services\Pagamento\PaymentSlipExpiredAlertService;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class CancelCustomerChargeService
{
    public function __construct(
        private readonly CancelPaymentSlipService $cancelPaymentSlipService,
        private readonly PaymentSlipExpiredAlertService $expiredAlertService,
        private readonly GenerateChargeReminderAlertService $reminderAlertService,
        private readonly GenerateCustomerChargeFromBillService $generateFromBill,
    ) {}

    /**
     * Cancela a cobrança. Quando ela veio de uma fatura de concessionária, $mode diz o que
     * fazer com a fatura (ver ChargeCancelMode). Com Reissue, devolve a nova cobrança.
     */
    public function handle(CustomerCharge $charge, ?string $reason = null, ChargeCancelMode $mode = ChargeCancelMode::CorrectBill): CustomerCharge
    {
        if ($charge->isPaid()) {
            throw new InvalidArgumentException('Não é possível cancelar uma cobrança já paga.');
        }

        if ($charge->isCancelled()) {
            throw new InvalidArgumentException('Esta cobrança já está cancelada.');
        }

        // Fora da transação: são chamadas HTTP ao provider, e se alguma falhar a cobrança
        // não pode ser cancelada com um boleto ainda pagável lá fora.
        $this->cancelPaymentSlipService->cancelActiveSlipsOf($charge);

        if ($charge->refresh()->isPaid()) {
            throw new InvalidArgumentException('Não é possível cancelar uma cobrança já paga.');
        }

        $cancelled = DB::transaction(function () use ($charge, $reason, $mode) {
            $charge->load('paymentSlips');

            foreach ($charge->paymentSlips as $paymentSlip) {
                if (! in_array($paymentSlip->status, ['paid', 'cancelled', 'expired', 'refunded'], true)) {
                    $paymentSlip->update([
                        'status' => 'cancelled',
                        'cancelled_at' => now(),
                        'error_message' => 'Cancelado automaticamente porque a cobrança foi cancelada.',
                    ]);
                }
            }

            $notes = trim(($charge->notes ? $charge->notes."\n" : '').($reason ? 'Cancelamento: '.$reason : 'Cobrança cancelada.'));

            $charge->update([
                'status' => 'cancelled',
                'cancelled_at' => now(),
                'notes' => $notes,
            ]);

            $charge = $charge->fresh();

            $this->expiredAlertService->resolveFor($charge, 'Cobrança cancelada.');
            $this->reminderAlertService->resolveFor($charge, 'Cobrança cancelada.');

            $bill = $charge->bill;

            CustomerChargeHistory::log(
                $charge,
                'cancelled',
                ($reason ? "Cobrança cancelada. Motivo: {$reason}" : 'Cobrança cancelada.')
                    .($bill ? ' '.match ($mode) {
                        ChargeCancelMode::Reissue => 'Nova cobrança gerada a partir da fatura.',
                        ChargeCancelMode::CorrectBill => "Fatura #{$bill->id} liberada para correção.",
                        ChargeCancelMode::Waive => "Fatura #{$bill->id} marcada para não ser cobrada.",
                    } : '')
            );

            if ($bill && $mode === ChargeCancelMode::Waive) {
                $bill->update(['charge_waived_at' => now(), 'charge_waived_by_user_id' => auth()->id()]);
            }

            return $charge;
        });

        if ($cancelled->bill && $mode === ChargeCancelMode::Reissue) {
            return $this->generateFromBill->handle($cancelled->bill->fresh());
        }

        return $cancelled;
    }
}
