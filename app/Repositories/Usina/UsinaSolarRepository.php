<?php

namespace App\Repositories\Usina;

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

        if (! empty($filters['consultor_id'])) {
            $query->where('consultor_user_id', (int) $filters['consultor_id']);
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

    private function scoped()
    {
        $user = auth()->user();

        return UsinaSolar::query()
            ->when($user && $user->role_id === RoleUser::$CONSULTOR, fn ($q) => $q->where('consultor_user_id', $user->id));
    }
}
