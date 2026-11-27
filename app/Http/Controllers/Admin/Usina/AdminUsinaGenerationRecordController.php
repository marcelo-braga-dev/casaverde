<?php

namespace App\Http\Controllers\Admin\Usina;

use App\Http\Controllers\Controller;
use App\Http\Requests\Usina\StoreUsinaGenerationRecordRequest;
use App\Models\Usina\UsinaGenerationRecord;
use App\Models\Usina\UsinaSolar;
use App\Services\Usina\UpsertUsinaGenerationRecordService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

// Visão "Geração" de Usinas: lançamento mensal de todas as usinas numa tela, por competência.
class AdminUsinaGenerationRecordController extends Controller
{
    public function index(Request $request): Response
    {
        // Padrão: mês anterior, que é o que chega na leitura da concessionária.
        $default = now()->subMonthNoOverflow();
        $month = $request->integer('month') ?: $default->month;
        $year = $request->integer('year') ?: $default->year;
        $previous = now()->setDate($year, $month, 1)->subMonthNoOverflow();

        $records = UsinaGenerationRecord::query()
            ->where('reference_year', $year)
            ->where('reference_month', $month)
            ->get()
            ->keyBy('usina_id');

        $previousRecords = UsinaGenerationRecord::query()
            ->where('reference_year', $previous->year)
            ->where('reference_month', $previous->month)
            ->get(['usina_id', 'generated_energy_kwh'])
            ->keyBy('usina_id');

        $usinas = UsinaSolar::query()
            ->with(['produtor', 'block:id,nome'])
            ->when($request->filled('search'), fn ($q) => $q->where('usina_nome', 'like', '%'.$request->string('search').'%'))
            ->orderBy('usina_nome')
            ->get()
            ->map(fn (UsinaSolar $usina) => [
                'id' => $usina->id,
                'usina_nome' => $usina->usina_nome,
                'uc' => $usina->uc,
                'produtor' => $usina->produtor?->display_name,
                'block' => $usina->block?->nome,
                'potencia_usina' => (float) $usina->potencia_usina,
                'media_geracao' => (float) $usina->media_geracao,
                'previous_generated' => isset($previousRecords[$usina->id]) ? (float) $previousRecords[$usina->id]->generated_energy_kwh : null,
                'record' => isset($records[$usina->id]) ? [
                    'generated_energy_kwh' => (float) $records[$usina->id]->generated_energy_kwh,
                    'injected_energy_kwh' => (float) $records[$usina->id]->injected_energy_kwh,
                    'compensated_energy_kwh' => (float) $records[$usina->id]->compensated_energy_kwh,
                    'available_energy_kwh' => (float) $records[$usina->id]->available_energy_kwh,
                    'notes' => $records[$usina->id]->notes,
                ] : null,
            ]);

        return Inertia::render('Admin/Usina/Generation/Index/Page', [
            'filters' => ['month' => $month, 'year' => $year, 'search' => $request->string('search')->toString()],
            'usinas' => $usinas,
        ]);
    }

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
