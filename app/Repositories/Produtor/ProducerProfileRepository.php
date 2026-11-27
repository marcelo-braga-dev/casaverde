<?php

namespace App\Repositories\Produtor;

use App\Enums\Produtor\ProducerProfileStatus;
use App\Models\Produtor\ProducerProfile;
use App\src\Roles\RoleUser;
use Illuminate\Support\Collection;

class ProducerProfileRepository
{
    public function queryList(array $filters = [])
    {
        $user = auth()->user();

        $query = ProducerProfile::query()
            ->with(['consultor', 'contacts'])
            ->orderByDesc('id');

        // Filtro por role
        if ($user && $user->role_id === RoleUser::$CONSULTOR) {
            $query->where('consultor_user_id', $user->id);
        }

        if ($user && $user->role_id === RoleUser::$PRODUTOR) {
            $query->where('platform_user_id', $user->id);
        }

        // Busca textual
        if (! empty($filters['search'])) {
            $search = '%'.$filters['search'].'%';
            $query->where(function ($q) use ($search) {
                $q->where('nome', 'like', $search)
                    ->orWhere('razao_social', 'like', $search)
                    ->orWhere('nome_fantasia', 'like', $search)
                    ->orWhere('cpf', 'like', $search)
                    ->orWhere('cnpj', 'like', $search)
                    ->orWhereHas('contacts', fn ($c) => $c->where('email', 'like', $search)
                        ->orWhere('celular', 'like', $search));
            });
        }

        // Tipo de pessoa
        if (! empty($filters['tipo_pessoa'])) {
            $query->where('tipo_pessoa', $filters['tipo_pessoa']);
        }

        // Status
        if (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return $query;
    }

    public function paginate(int $perPage = 15, array $filters = [])
    {
        return $this->queryList($filters)->paginate($perPage)->withQueryString();
    }

    // Quadro de status: consultor vê só a própria carteira; inativos/cancelados antigos ficam fora.
    public function pipeline(array $filters, int $closedVisibleDays): Collection
    {
        $user = auth()->user();
        $consultorId = $user?->role_id === RoleUser::$CONSULTOR
            ? $user->id
            : (isset($filters['consultor_id']) && $filters['consultor_id'] !== '' ? (int) $filters['consultor_id'] : null);

        $query = ProducerProfile::query()
            ->with([
                'consultor:id,name',
                'proposals' => fn ($q) => $q->latest('id')->select(['id', 'producer_profile_id', 'potencia_usina', 'media_geracao', 'valor_investimento']),
            ])
            ->withCount('usinas')
            ->withSum('usinas as usinas_potencia', 'potencia_usina')
            ->withSum('usinas as usinas_geracao', 'media_geracao')
            ->somenteDoConsultor($consultorId)
            ->whereIn('status', array_column(ProducerProfileStatus::options(), 'value'))
            ->where(function ($q) use ($closedVisibleDays) {
                $q->whereNotIn('status', ProducerProfileStatus::closedValues())
                    ->orWhere('status_changed_at', '>=', now()->subDays($closedVisibleDays))
                    ->orWhereNull('status_changed_at');
            });

        if (! empty($filters['search'])) {
            $search = '%'.$filters['search'].'%';
            $digits = preg_replace('/\D+/', '', $filters['search']);
            $query->where(function ($q) use ($search, $digits) {
                $q->where('nome', 'like', $search)
                    ->orWhere('razao_social', 'like', $search)
                    ->orWhere('nome_fantasia', 'like', $search)
                    ->orWhereHas('usinas', fn ($u) => $u->where('usina_nome', 'like', $search));
                if ($digits !== '') {
                    $q->orWhere('cpf', 'like', "%{$digits}%")->orWhere('cnpj', 'like', "%{$digits}%");
                }
            });
        }

        if (! empty($filters['tipo_pessoa'])) {
            $query->where('tipo_pessoa', $filters['tipo_pessoa']);
        }

        return $query->orderBy('status_changed_at')->orderBy('id')->get();
    }

    public function findById(int $id): ?ProducerProfile
    {
        return $this->queryList()->find($id);
    }
}
