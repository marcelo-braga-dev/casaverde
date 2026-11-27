<?php

namespace App\Repositories\Usina;

use App\Enums\Usina\UsinaOperationalStatus;
use App\Models\Cliente\ClientUsinaLink;
use App\Models\Usina\UsinaSolar;
use App\src\Roles\RoleUser;

class UsinaSolarRepository
{
    public function queryList(array $filters = [])
    {
        $query = $this->scoped()
            ->with(['produtor', 'consultor:id,name', 'concessionaria:id,nome', 'block:id,nome', 'address'])
            ->withCount('activeClientLinks')
            ->orderByDesc('id');

        if (! empty($filters['search'])) {
            $search = '%'.$filters['search'].'%';
            $query->where(function ($q) use ($search) {
                $q->where('usina_nome', 'like', $search)
                    ->orWhere('uc', 'like', $search)
                    ->orWhereHas('produtor', fn ($p) => $p->where('nome', 'like', $search)
                        ->orWhere('razao_social', 'like', $search)
                        ->orWhere('nome_fantasia', 'like', $search))
                    ->orWhereHas('concessionaria', fn ($c) => $c->where('nome', 'like', $search))
                    ->orWhereHas('consultor', fn ($c) => $c->where('name', 'like', $search));
            });
        }

        if (! empty($filters['operational_status'])) {
            $query->where('operational_status', $filters['operational_status']);
        }

        if (! empty($filters['usina_block_id'])) {
            $filters['usina_block_id'] === 'none'
                ? $query->whereNull('usina_block_id')
                : $query->where('usina_block_id', (int) $filters['usina_block_id']);
        }

        if (! empty($filters['concessionaria_id'])) {
            $query->where('concessionaria_id', $filters['concessionaria_id']);
        }

        return $query;
    }

    public function paginate(int $perPage = 15, array $filters = [])
    {
        return $this->queryList($filters)->paginate($perPage)->withQueryString();
    }

    // Indicadores do topo da lista (antiga Gestão de Energia), sempre na carteira de quem vê.
    public function summary(): array
    {
        $totals = $this->scoped()
            ->selectRaw('count(*) as usinas, sum(potencia_usina) as potencia, sum(energia_disponivel_kwh) as disponivel, sum(energia_alocada_kwh) as alocada, sum(energia_saldo_kwh) as saldo')
            ->first();

        $attention = $this->scoped()
            ->whereIn('operational_status', [
                UsinaOperationalStatus::Maintenance->value,
                UsinaOperationalStatus::Blocked->value,
                UsinaOperationalStatus::PendingDocumentation->value,
            ])
            ->count();

        $available = (float) ($totals->disponivel ?? 0);
        $allocated = (float) ($totals->alocada ?? 0);

        return [
            'usinas' => (int) ($totals->usinas ?? 0),
            'potencia_kwp' => (float) ($totals->potencia ?? 0),
            'available_kwh' => $available,
            'allocated_kwh' => $allocated,
            'remaining_kwh' => (float) ($totals->saldo ?? 0),
            'occupancy' => $available > 0 ? round($allocated / $available * 100, 1) : 0,
            'attention' => $attention,
            'active_links' => ClientUsinaLink::query()
                ->where('is_active', true)
                ->whereIn('usina_id', $this->scoped()->select('id'))
                ->count(),
        ];
    }

    private function scoped()
    {
        $user = auth()->user();

        return UsinaSolar::query()
            ->when($user && $user->role_id === RoleUser::$CONSULTOR, fn ($q) => $q->where('consultor_user_id', $user->id));
    }
}
