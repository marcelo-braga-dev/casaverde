<?php

namespace App\Http\Controllers\Admin\Usina;

use App\Http\Controllers\Controller;
use App\Http\Requests\Usina\StoreUsinaBlockRequest;
use App\Models\Usina\UsinaBlock;
use App\Models\Usina\UsinaSolar;
use App\src\Roles\RoleUser;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

// Grupos de Usinas (blocos): agrupam usinas por região, cooperativa/consórcio ou estratégia de
// rateio. Tela própria no submenu; o quadro de usinas filtra por grupo (o show redireciona para lá).
class UsinaBlockController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        // Consultor vê os grupos com os números só das usinas da própria carteira.
        $mine = fn ($q) => $q->when($user->role_id === RoleUser::$CONSULTOR, fn ($w) => $w->where('consultor_user_id', $user->id));

        $blocks = UsinaBlock::query()
            ->withCount(['usinas' => $mine])
            ->withSum(['usinas as potencia' => $mine], 'potencia_usina')
            ->withSum(['usinas as disponivel' => $mine], 'energia_disponivel_kwh')
            ->withSum(['usinas as alocada' => $mine], 'energia_alocada_kwh')
            ->orderBy('nome')
            ->get()
            ->map(fn (UsinaBlock $block) => [
                'id' => $block->id,
                'nome' => $block->nome,
                'descricao' => $block->descricao,
                'status' => $block->status,
                'usinas_count' => (int) $block->usinas_count,
                'potencia' => (float) $block->potencia,
                'disponivel' => (float) $block->disponivel,
                'alocada' => (float) $block->alocada,
            ]);

        return Inertia::render('Consultor/Producer/Usina/Groups/Page', [
            'blocks' => $blocks,
            'ungrouped' => UsinaSolar::query()->whereNull('usina_block_id')->where($mine)->count(),
            'canManage' => $user->role_id === RoleUser::$ADMIN,
        ]);
    }

    public function show(UsinaBlock $usinaBlock): RedirectResponse
    {
        return redirect()->route('consultor.producer.usinas.index', ['usina_block_id' => $usinaBlock->id]);
    }

    public function store(StoreUsinaBlockRequest $request): RedirectResponse
    {
        $block = UsinaBlock::create($request->validated());

        return redirect()->back()->with('success', "Grupo {$block->nome} criado.");
    }

    public function update(StoreUsinaBlockRequest $request, UsinaBlock $usinaBlock): RedirectResponse
    {
        $usinaBlock->update($request->validated());

        return redirect()->back()->with('success', "Grupo {$usinaBlock->nome} atualizado.");
    }
}
