<?php

namespace App\Repositories\Cliente;

use App\Enums\Cliente\ClientProfileStatus;
use App\Models\Cliente\ClientProfile;
use App\src\Roles\RoleUser;
use Illuminate\Support\Collection;

class ClientProfileRepository
{
    public function queryList(array $filters = [])
    {
        $user = auth()->user();

        $query = ClientProfile::query()
            ->with([
                'consultor',
                'platformUser',
                'activeUsinaLink.usina',
                'activeDiscountRule',
                'contacts',
            ]);

        // Filtro por role
        if ($user && $user->role_id === RoleUser::$CONSULTOR) {
            $query->where('consultor_user_id', $user->id);
        }

        if ($user && $user->role_id === RoleUser::$CLIENTE) {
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
                    ->orWhere('client_code', 'like', $search)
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

        return $query->orderByDesc('id');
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

        $closed = array_map(
            fn (ClientProfileStatus $status) => $status->value,
            array_filter(ClientProfileStatus::cases(), fn (ClientProfileStatus $status) => $status->isClosed())
        );

        $query = ClientProfile::query()
            ->with([
                'consultor:id,name',
                'proposals' => fn ($q) => $q->latest('id')->select(['id', 'client_profile_id', 'media_consumo', 'valor_medio', 'discount_percent']),
            ])
            ->withCount([
                'consumerUnits',
                'usinaLinks as active_usina_links_count' => fn ($q) => $q->where('is_active', true),
            ])
            ->somenteDoConsultor($consultorId)
            ->whereIn('status', array_column(ClientProfileStatus::options(), 'value'))
            ->where(function ($q) use ($closed, $closedVisibleDays) {
                $q->whereNotIn('status', $closed)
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
                    ->orWhere('client_code', 'like', $search);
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

    public function findById(int $id): ?ClientProfile
    {
        return $this->queryList()->find($id);
    }
}
