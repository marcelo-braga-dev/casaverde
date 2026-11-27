<?php

namespace App\Services\Cobranca;

use App\Enums\Cobranca\CustomerChargeStatus;
use App\Enums\Pagamento\PaymentSlipStatus;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Pagamento\PaymentSlip;
use App\Services\Pagamento\GeneratePaymentSlipService;

// Dados do painel lateral da cobrança (quadro, lista e Boletos e Pix): a cobrança, o boleto/Pix
// ativo, as tentativas anteriores e o histórico — o suficiente para cobrar sem trocar de tela.
class ChargePanelService
{
    public function __construct(
        private readonly GeneratePaymentSlipService $generateService,
    ) {}

    public function build(CustomerCharge $charge): array
    {
        $charge->loadMissing([
            'clientProfile.consultor:id,name',
            'clientProfile.contacts',
            'usina:id,usina_nome',
            'paymentSlips' => fn ($q) => $q->latest('id'),
            'histories.user:id,name',
        ]);

        $slips = $charge->paymentSlips;
        $active = $slips->first(fn (PaymentSlip $slip) => $slip->isActive());
        $payable = in_array($charge->status, CustomerChargeStatus::payableValues(), true);
        $dueDate = $charge->due_date;

        return [
            'charge' => [
                'id' => $charge->id,
                'status' => $charge->status,
                'status_label' => CustomerChargeStatus::from($charge->status)->label(),
                'client_id' => $charge->client_profile_id,
                'client_name' => $charge->clientProfile?->display_name ?? 'Cliente #'.$charge->client_profile_id,
                'phone' => $charge->clientProfile?->contacts?->celular ?: $charge->clientProfile?->contacts?->telefone,
                'consultor' => $charge->clientProfile?->consultor?->name,
                'usina' => $charge->usina?->usina_nome,
                'reference_label' => $charge->reference_label,
                'original_amount' => (float) $charge->original_amount,
                'discount_percent' => (float) $charge->discount_percent,
                'discount_amount' => (float) $charge->discount_amount,
                'manual_discount_amount' => (float) $charge->manual_discount_amount,
                'manual_addition_amount' => (float) $charge->manual_addition_amount,
                'final_amount' => (float) $charge->final_amount,
                'due_date' => $dueDate?->format('d/m/Y'),
                'days_to_due' => $dueDate ? (int) today()->diffInDays($dueDate, false) : null,
                'paid_at' => $charge->paid_at?->format('d/m/Y H:i'),
                'bill_id' => $charge->concessionaire_bill_id,
            ],
            'active_slip' => $active ? $this->slip($active) : null,
            'slips' => $slips->map(fn (PaymentSlip $slip) => $this->slip($slip))->values(),
            'history' => $charge->histories->take(12)->map(fn ($history) => [
                'id' => $history->id,
                'description' => $history->description,
                'user' => $history->user?->name,
                'at' => $history->created_at?->format('d/m/Y H:i'),
            ])->values(),
            'can' => [
                'generate' => $payable && ! $active,
                'boleto' => $payable && ! $active && $this->generateService->resolveAddress($charge) !== null,
            ],
        ];
    }

    private function slip(PaymentSlip $slip): array
    {
        $status = PaymentSlipStatus::tryFrom($slip->status);

        return [
            'id' => $slip->id,
            'method' => $slip->payment_method,
            'status' => $slip->status,
            'status_label' => $slip->isActive() ? 'Aguardando pagamento' : ($status?->label() ?? $slip->status),
            'active' => $slip->isActive(),
            'amount' => (float) $slip->amount,
            'due_date' => $slip->due_date?->format('d/m/Y'),
            'generated_at' => $slip->generated_at?->format('d/m/Y H:i'),
            'paid_at' => $slip->paid_at?->format('d/m/Y H:i'),
            'pix_copy_paste' => $slip->pix_copy_paste,
            'digitable_line' => $slip->digitable_line,
            'has_pdf' => $slip->provider === 'mercado_pago' && $slip->barcode && $slip->digitable_line,
            'checkout_url' => $slip->checkout_url,
            'error' => $slip->error_message,
            'can_sync' => ! in_array($slip->status, [PaymentSlipStatus::PAID->value, PaymentSlipStatus::REFUNDED->value], true),
            'can_cancel' => $slip->isActive(),
        ];
    }
}
