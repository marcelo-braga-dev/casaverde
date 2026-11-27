<?php

namespace App\Services\Board;

use App\Enums\Usina\UsinaOnboardingStage;
use App\Enums\Usina\UsinaOperationalStatus;
use App\Models\Usina\UsinaGenerationRecord;
use App\Models\Usina\UsinaSolar;
use App\Repositories\Usina\UsinaSolarRepository;
use Illuminate\Support\Collection;

// Quadro único de usinas: as etapas de implantação (onboarding) seguidas da situação
// operacional. A coluna sai de onboarding_stage enquanto a implantação não termina e,
// depois, de operational_status — os dois campos viram uma régua só.
class UsinaBoardService
{
    public const ONBOARDING_STALLED_AFTER_DAYS = 14;

    public const ATTENTION_STALLED_AFTER_DAYS = 15;

    public const OPERATING = [
        UsinaOperationalStatus::Active,
        UsinaOperationalStatus::Maintenance,
        UsinaOperationalStatus::Blocked,
        UsinaOperationalStatus::Inactive,
    ];

    public function __construct(
        private readonly UsinaSolarRepository $repository,
    ) {}

    public static function stages(): array
    {
        $onboarding = collect(UsinaOnboardingStage::cases())
            ->reject(fn (UsinaOnboardingStage $stage) => $stage === UsinaOnboardingStage::Completed)
            ->map(fn (UsinaOnboardingStage $stage) => [
                'value' => $stage->value,
                'label' => $stage->label(),
                'description' => $stage->description(),
                'color' => $stage->color(),
                'group' => 'onboarding',
                'closed' => false,
            ]);

        $operating = [
            ['value' => 'active', 'label' => 'Em operação', 'description' => 'Gerando e pronta para o rateio', 'color' => '#16A34A', 'group' => 'operating', 'closed' => false],
            ['value' => 'maintenance', 'label' => 'Em manutenção', 'description' => 'Geração parada ou reduzida', 'color' => '#D97706', 'group' => 'operating', 'closed' => false],
            ['value' => 'blocked', 'label' => 'Bloqueada', 'description' => 'Impedida de operar', 'color' => '#DC2626', 'group' => 'operating', 'closed' => true],
            ['value' => 'inactive', 'label' => 'Inativa', 'description' => 'Fora da operação', 'color' => '#94A3B8', 'group' => 'operating', 'closed' => true],
        ];

        return [...$onboarding->values()->all(), ...$operating];
    }

    public static function stageOf(UsinaSolar $usina): string
    {
        if ($usina->onboarding_stage && $usina->onboarding_stage !== UsinaOnboardingStage::Completed) {
            return $usina->onboarding_stage->value;
        }

        return match ($usina->operational_status) {
            UsinaOperationalStatus::Maintenance => 'maintenance',
            UsinaOperationalStatus::Blocked => 'blocked',
            UsinaOperationalStatus::Inactive => 'inactive',
            // Documentação pendente sem onboarding em andamento = ainda na análise de documentos.
            UsinaOperationalStatus::PendingDocumentation => UsinaOnboardingStage::DocumentAnalysis->value,
            default => 'active',
        };
    }

    // Competência de referência da geração: o mês anterior, que é o lido pela concessionária.
    public static function generationReference(): array
    {
        $date = now()->subMonthNoOverflow();

        return ['month' => $date->month, 'year' => $date->year, 'label' => $date->format('m/Y')];
    }

    public function cards(array $filters): Collection
    {
        $usinas = $this->repository->queryList($filters)
            ->reorder()
            ->orderBy('status_changed_at')
            ->orderBy('id')
            ->get();

        $reference = self::generationReference();
        $generated = UsinaGenerationRecord::query()
            ->whereIn('usina_id', $usinas->modelKeys())
            ->where('reference_year', $reference['year'])
            ->where('reference_month', $reference['month'])
            ->pluck('generated_energy_kwh', 'usina_id');

        return $usinas->map(fn (UsinaSolar $usina) => $this->card($usina, $generated))->values();
    }

    private function card(UsinaSolar $usina, Collection $generated): array
    {
        $stage = self::stageOf($usina);
        $onboarding = ! in_array($stage, ['active', 'maintenance', 'blocked', 'inactive'], true);
        $days = $usina->status_changed_at ? (int) $usina->status_changed_at->diffInDays(now()) : null;

        $stalled = $days !== null && match (true) {
            $onboarding => $days > self::ONBOARDING_STALLED_AFTER_DAYS,
            $stage === 'maintenance' => $days > self::ATTENTION_STALLED_AFTER_DAYS,
            default => false,
        };

        return [
            'id' => $usina->id,
            'stage' => $stage,
            'onboarding' => $onboarding,
            'usina_nome' => $usina->usina_nome,
            'uc' => $usina->uc,
            'produtor' => $usina->produtor?->display_name,
            'consultor' => $usina->consultor?->name,
            'concessionaria' => $usina->concessionaria?->nome,
            'cidade' => $usina->address?->cidade
                ? trim($usina->address->cidade.($usina->address->estado ? '/'.$usina->address->estado : ''))
                : null,
            'block' => $usina->block ? ['id' => $usina->block->id, 'nome' => $usina->block->nome] : null,
            'potencia_usina' => (float) $usina->potencia_usina,
            'media_geracao' => (float) $usina->media_geracao,
            'energia_disponivel_kwh' => (float) $usina->energia_disponivel_kwh,
            'energia_alocada_kwh' => (float) $usina->energia_alocada_kwh,
            'clients' => (int) $usina->active_client_links_count,
            // Geração do mês de referência: só cobrada das usinas em operação ou manutenção.
            'generation' => in_array($stage, ['active', 'maintenance'], true) ? [
                'done' => $generated->has($usina->id),
                'kwh' => $generated->has($usina->id) ? (float) $generated[$usina->id] : null,
            ] : null,
            'days_in_stage' => $days,
            'stalled' => $stalled,
        ];
    }
}
