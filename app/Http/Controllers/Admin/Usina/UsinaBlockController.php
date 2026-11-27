<?php

namespace App\Http\Controllers\Admin\Usina;

use App\Http\Controllers\Controller;
use App\Http\Requests\Usina\StoreUsinaBlockRequest;
use App\Models\Usina\UsinaBlock;
use Illuminate\Http\RedirectResponse;

// Grupos (blocos) de usinas: gerenciados no diálogo "Grupos" da lista de usinas, que também
// filtra por grupo. As antigas telas próprias redirecionam para a lista.
class UsinaBlockController extends Controller
{
    public function index(): RedirectResponse
    {
        return redirect()->route('consultor.producer.usinas.index');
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
