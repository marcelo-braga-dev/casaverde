<?php

namespace App\Http\Controllers\Admin\Usina;

use App\Http\Controllers\Controller;
use App\Http\Requests\Usina\StoreUsinaGenerationRecordRequest;
use App\Services\Usina\UpsertUsinaGenerationRecordService;
use Illuminate\Http\RedirectResponse;

// Lançamento da geração mensal, feito pelo quadro de usinas e pela ficha da usina.
class AdminUsinaGenerationRecordController extends Controller
{
    public function store(
        StoreUsinaGenerationRecordRequest $request,
        UpsertUsinaGenerationRecordService $service
    ): RedirectResponse {
        $record = $service->handle($request->validated());

        return redirect()
            ->back()
            ->with('success', "Geração de {$record->usina?->usina_nome} em ".str_pad((string) $record->reference_month, 2, '0', STR_PAD_LEFT)."/{$record->reference_year} salva.");
    }
}
