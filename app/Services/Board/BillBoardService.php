<?php

namespace App\Services\Board;

use App\Models\Fatura\ConcessionaireBill;
use App\Services\Fatura\ApproveConcessionaireBillService;
use Illuminate\Support\Collection;

// Quadro das faturas de concessionária pelo fluxo de faturamento: as colunas saem do status de
// revisão, das pendências que bloqueiam a aprovação e da cobrança gerada.
class BillBoardService
{
    public const STALLED_AFTER_DAYS = 3;

    // Aprovadas com cobrança saem do quadro depois desse prazo (sem filtro de competência).
    public const APPROVED_VISIBLE_DAYS = 30;

    public function __construct(
        private readonly ApproveConcessionaireBillService $approveService,
    ) {}

    public static function stages(): array
    {
        return [
            ['value' => 'blocked', 'label' => 'Com pendências', 'description' => 'Corrigir antes de aprovar', 'color' => '#DC2626', 'closed' => false],
            ['value' => 'ready', 'label' => 'Prontas para aprovar', 'description' => 'Arraste para aprovar e gerar a cobrança', 'color' => '#2563EB', 'closed' => false],
            ['value' => 'no_charge', 'label' => 'Aprovadas sem cobrança', 'description' => 'Gere a cobrança (corrija a fatura antes, se preciso)', 'color' => '#D97706', 'closed' => false],
            ['value' => 'charged', 'label' => 'Cobrança gerada', 'description' => 'Acompanhe no quadro de cobranças', 'color' => '#16A34A', 'closed' => false],
            ['value' => 'waived', 'label' => 'Não cobrar', 'description' => 'Cobrança cancelada em definitivo', 'color' => '#94A3B8', 'closed' => true],
        ];
    }

    public function cards(array $filters): Collection
    {
        $hasPeriod = ! empty($filters['reference_month']) || ! empty($filters['reference_year']);

        return ConcessionaireBill::query()
            ->with(['clientProfile', 'concessionaria:id,nome', 'issues', 'customerCharge'])
            ->whereIn('review_status', ['pending_review', 'corrected', 'approved'])
            // Pendentes são sempre trabalho a fazer; aprovadas só as recentes, salvo filtro de competência.
            ->when(! $hasPeriod, fn ($q) => $q->where(fn ($w) => $w->where('review_status', '!=', 'approved')
                ->orWhere('reviewed_at', '>=', now()->subDays(self::APPROVED_VISIBLE_DAYS))
                ->orWhere(fn ($pending) => $pending->whereNull('charge_waived_at')->whereDoesntHave('customerCharge'))))
            ->when($filters['reference_month'] ?? null, fn ($q, $month) => $q->where('reference_month', $month))
            ->when($filters['reference_year'] ?? null, fn ($q, $year) => $q->where('reference_year', $year))
            ->when($filters['client_name'] ?? null, fn ($q, $name) => $q->whereHas('clientProfile', fn ($c) => $c
                ->where('nome', 'like', "%{$name}%")
                ->orWhere('razao_social', 'like', "%{$name}%")
                ->orWhere('nome_fantasia', 'like', "%{$name}%")))
            ->when($filters['concessionaria_id'] ?? null, fn ($q, $id) => $q->where('concessionaria_id', $id))
            ->orderBy('created_at')
            ->get()
            ->map(fn (ConcessionaireBill $bill) => $this->card($bill))
            ->values();
    }

    private function card(ConcessionaireBill $bill): array
    {
        $approved = $bill->review_status === 'approved';
        $blockers = $approved ? [] : $this->approveService->blockers($bill);
        $charge = $bill->customerCharge;

        $stage = match (true) {
            ! $approved && $blockers !== [] => 'blocked',
            ! $approved => 'ready',
            $charge === null && $bill->isChargeWaived() => 'waived',
            $charge === null => 'no_charge',
            default => 'charged',
        };

        $since = $approved ? ($bill->reviewed_at ?? $bill->updated_at) : $bill->created_at;
        $days = $since ? (int) $since->diffInDays(now()) : null;

        return [
            'id' => $bill->id,
            'stage' => $stage,
            'client_name' => $bill->clientProfile?->display_name ?? 'Cliente #'.$bill->client_profile_id,
            'unidade_consumidora' => $bill->unidade_consumidora,
            'concessionaria' => $bill->concessionaria?->nome,
            'reference_label' => $bill->reference_label,
            'vencimento' => $bill->vencimento?->format('d/m/Y'),
            'vencimento_passed' => $bill->vencimento !== null && $bill->vencimento->lt(today()),
            'valor_total' => (float) $bill->valor_total,
            'consumo_kwh' => (float) $bill->consumo_kwh,
            'charge_estimate' => $this->chargeEstimate($bill),
            'blockers' => $blockers,
            'open_issues' => $approved ? [] : $bill->issues
                ->where('is_resolved', false)
                ->whereIn('severity', ['error', 'critical'])
                ->map(fn ($issue) => ['id' => $issue->id, 'message' => $issue->message, 'severity' => $issue->severity])
                ->values()
                ->all(),
            'charge' => $charge ? [
                'id' => $charge->id,
                'status' => $charge->status,
                'final_amount' => (float) $charge->final_amount,
            ] : null,
            'waived_at' => $bill->charge_waived_at?->format('d/m/Y'),
            'days_in_stage' => $days,
            'stalled' => in_array($stage, ['blocked', 'ready', 'no_charge'], true) && $days !== null && $days > self::STALLED_AFTER_DAYS,
        ];
    }

    // Mesma conta de GenerateCustomerChargeFromBillService: consumo injetado menos o desconto.
    private function chargeEstimate(ConcessionaireBill $bill): float
    {
        $base = abs((float) $bill->injected_consumption_amount);

        return round(max(0, $base - $base * ((float) $bill->injected_consumption_discount_percent / 100)), 2);
    }
}
