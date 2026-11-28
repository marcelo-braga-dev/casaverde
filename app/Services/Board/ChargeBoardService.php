<?php

namespace App\Services\Board;

use App\Enums\Cobranca\CustomerChargeStatus;
use App\Enums\Pagamento\PaymentSlipStatus;
use App\Models\Cobranca\CustomerCharge;
use Illuminate\Support\Collection;

class ChargeBoardService
{
    // Pagas e canceladas saem do quadro depois desse prazo (sem filtro de competência).
    public const CLOSED_VISIBLE_DAYS = 30;

    public const DRAFT_STALLED_AFTER_DAYS = 2;

    public static function stages(): array
    {
        $meta = [
            CustomerChargeStatus::DRAFT->value => ['Revisar valor e vencimento antes de abrir', '#64748B', false],
            CustomerChargeStatus::OPEN->value => ['Aguardando pagamento do cliente', '#2563EB', false],
            CustomerChargeStatus::OVERDUE->value => ['Vencimento passou sem pagamento', '#DC2626', false],
            CustomerChargeStatus::PAID->value => ['Pagamento confirmado', '#16A34A', true],
            CustomerChargeStatus::CANCELLED->value => ['Não será mais cobrada', '#94A3B8', true],
        ];

        return array_map(fn (CustomerChargeStatus $status) => [
            'value' => $status->value,
            'label' => $status->label(),
            'description' => $meta[$status->value][0],
            'color' => $meta[$status->value][1],
            'closed' => $meta[$status->value][2],
        ], [
            CustomerChargeStatus::DRAFT,
            CustomerChargeStatus::OPEN,
            CustomerChargeStatus::OVERDUE,
            CustomerChargeStatus::PAID,
            CustomerChargeStatus::CANCELLED,
        ]);
    }

    public function cards(array $filters): Collection
    {
        $hasPeriod = ! empty($filters['reference_month']) || ! empty($filters['reference_year']);

        return CustomerCharge::query()
            ->somenteMinhasCobrancas()
            ->with([
                'clientProfile.consultor:id,name',
                'paymentSlips' => fn ($q) => $q->latest('id')->select(['id', 'customer_charge_id', 'provider', 'status', 'payment_method', 'due_date', 'pix_copy_paste', 'barcode', 'digitable_line']),
            ])
            ->when(! $hasPeriod, fn ($q) => $q->where(fn ($w) => $w
                ->whereNotIn('status', CustomerChargeStatus::finalValues())
                ->orWhere('paid_at', '>=', now()->subDays(self::CLOSED_VISIBLE_DAYS))
                ->orWhere('cancelled_at', '>=', now()->subDays(self::CLOSED_VISIBLE_DAYS))))
            ->when($filters['reference_month'] ?? null, fn ($q, $month) => $q->where('reference_month', $month))
            ->when($filters['reference_year'] ?? null, fn ($q, $year) => $q->where('reference_year', $year))
            ->when($filters['client_name'] ?? null, fn ($q, $name) => $q->whereHas('clientProfile', fn ($c) => $c
                ->where('nome', 'like', "%{$name}%")
                ->orWhere('razao_social', 'like', "%{$name}%")
                ->orWhere('nome_fantasia', 'like', "%{$name}%")))
            ->when($filters['consultor_id'] ?? null, fn ($q, $id) => $q->whereHas('clientProfile', fn ($c) => $c->where('consultor_user_id', $id)))
            ->orderBy('due_date')
            ->orderBy('id')
            ->get()
            ->map(fn (CustomerCharge $charge) => $this->card($charge))
            ->values();
    }

    private function card(CustomerCharge $charge): array
    {
        $slips = $charge->paymentSlips;
        $activeSlip = $slips->first(fn ($slip) => $slip->isActive());
        $payable = in_array($charge->status, CustomerChargeStatus::payableValues(), true);
        $dueDate = $charge->due_date;
        $daysToDue = $dueDate ? (int) today()->diffInDays($dueDate, false) : null;

        $slip = match (true) {
            ! $payable => null,
            $activeSlip !== null => [
                'state' => 'active',
                'label' => ($activeSlip->payment_method === 'boleto' ? 'Boleto' : 'Pix').' emitido',
                'id' => $activeSlip->id,
                'method' => $activeSlip->payment_method,
                'pix_copy_paste' => $activeSlip->pix_copy_paste,
                'has_pdf' => $activeSlip->provider === 'mercado_pago' && $activeSlip->barcode && $activeSlip->digitable_line,
            ],
            $slips->contains('status', PaymentSlipStatus::EXPIRED->value) => ['state' => 'expired', 'label' => 'Boleto vencido, emitir novo'],
            default => ['state' => 'missing', 'label' => 'Sem boleto/Pix'],
        };

        $draftDays = $charge->status === CustomerChargeStatus::DRAFT->value && $charge->created_at
            ? (int) $charge->created_at->diffInDays(now())
            : null;

        return [
            'id' => $charge->id,
            'status' => $charge->status,
            'client_profile_id' => $charge->client_profile_id,
            'bill_id' => $charge->concessionaire_bill_id,
            'client_name' => $charge->clientProfile?->display_name ?? 'Cliente #'.$charge->client_profile_id,
            'consultor' => $charge->clientProfile?->consultor?->name,
            'reference_label' => $charge->reference_label,
            'final_amount' => (float) $charge->final_amount,
            'due_date' => $dueDate?->format('d/m/Y'),
            'days_to_due' => $daysToDue,
            'due_passed' => $daysToDue !== null && $daysToDue < 0,
            'slip' => $slip,
            'paid_at' => $charge->paid_at?->format('d/m/Y'),
            'days_in_stage' => $draftDays,
            'stalled' => $draftDays !== null && $draftDays > self::DRAFT_STALLED_AFTER_DAYS
                || ($payable && $slip && $slip['state'] !== 'active'),
        ];
    }
}
