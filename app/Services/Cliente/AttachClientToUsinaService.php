<?php

namespace App\Services\Cliente;

use App\Enums\Cliente\ClientUsinaLinkStatus;
use App\Models\Cliente\ClientProfile;
use App\Models\Cliente\ClientUsinaLink;
use App\Models\Cliente\ConsumerUnit;
use App\Models\Usina\UsinaSolar;
use App\Services\Usina\RecalculateUsinaEnergyService;
use Illuminate\Support\Facades\DB;

class AttachClientToUsinaService
{
    public function __construct(
        private readonly RecalculateUsinaEnergyService $recalculateUsinaEnergyService,
    ) {}

    public function handle(
        ClientProfile $clientProfile,
        int $usinaId,
        string $startedAt,
        ?string $notes = null,
        ?int $consumerUnitId = null,
        float $consumptionPercentage = 100.0
    ): ClientUsinaLink {
        return DB::transaction(function () use ($clientProfile, $usinaId, $startedAt, $notes, $consumerUnitId, $consumptionPercentage) {
            $query = ClientUsinaLink::query()
                ->where('client_profile_id', $clientProfile->id)
                ->where('is_active', true);

            if ($consumerUnitId) {
                // UC informada: encerra apenas o vínculo ativo desta UC com a MESMA usina
                // (re-vínculo/atualização). Vínculos ativos com outras usinas são preservados,
                // permitindo que a UC tenha consumo alocado em múltiplas usinas simultaneamente.
                $query->where('consumer_unit_id', $consumerUnitId)
                    ->where('usina_id', $usinaId);
            }
            // Sem UC informada: encerra todos os vínculos ativos do cliente (comportamento legado)

            $affectedUsinaIds = (clone $query)->pluck('usina_id')->push($usinaId)->unique();

            $query->update([
                'is_active' => false,
                'status' => ClientUsinaLinkStatus::Finished->value,
                'ended_at' => $startedAt,
                'updated_by_user_id' => auth()->id(),
            ]);

            $link = ClientUsinaLink::create([
                'client_profile_id' => $clientProfile->id,
                'consumer_unit_id' => $consumerUnitId,
                'usina_id' => $usinaId,
                'started_at' => $startedAt,
                'notes' => $notes,
                'is_active' => true,
                'status' => ClientUsinaLinkStatus::Active->value,
                'consumption_percentage' => $consumptionPercentage,
                'allocated_energy_kwh' => $this->allocatedEnergy($clientProfile, $consumerUnitId, $consumptionPercentage),
                'created_by_user_id' => auth()->id(),
                'updated_by_user_id' => auth()->id(),
            ]);

            $this->recalculateUsinas($affectedUsinaIds);

            return $link;
        });
    }

    public function endLink(ClientUsinaLink $link): void
    {
        DB::transaction(function () use ($link) {
            $link->update([
                'is_active' => false,
                'status' => ClientUsinaLinkStatus::Finished,
                'ended_at' => now(),
                'updated_by_user_id' => auth()->id(),
            ]);

            $this->recalculateUsinas(collect([$link->usina_id]));
        });
    }

    public function refreshConsumerUnit(ConsumerUnit $consumerUnit): void
    {
        DB::transaction(function () use ($consumerUnit) {
            $links = ClientUsinaLink::query()
                ->where('consumer_unit_id', $consumerUnit->id)
                ->active()
                ->get();

            $links->each(fn (ClientUsinaLink $link) => $link->update([
                'allocated_energy_kwh' => round((float) $consumerUnit->consumo_previsto_kwh_mes * (float) $link->consumption_percentage / 100, 3),
            ]));

            $this->recalculateUsinas($links->pluck('usina_id')->unique());
        });
    }

    // Energia que o vínculo consome da usina: a parcela do consumo previsto da UC (ou de
    // todas as UCs do cliente, no vínculo legado sem UC). É o que alimenta a ocupação da usina.
    private function allocatedEnergy(ClientProfile $clientProfile, ?int $consumerUnitId, float $percentage): float
    {
        $consumption = (float) ConsumerUnit::query()
            ->where('client_profile_id', $clientProfile->id)
            ->when($consumerUnitId, fn ($q) => $q->whereKey($consumerUnitId))
            ->sum('consumo_previsto_kwh_mes');

        return round($consumption * $percentage / 100, 3);
    }

    private function recalculateUsinas($usinaIds): void
    {
        UsinaSolar::query()
            ->whereIn('id', $usinaIds->filter())
            ->lockForUpdate()
            ->get()
            ->each(fn (UsinaSolar $usina) => $this->recalculateUsinaEnergyService->handle($usina));
    }
}
