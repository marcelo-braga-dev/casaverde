<?php

namespace App\Http\Controllers\Admin\Usina;

use App\Http\Controllers\Controller;
use App\Http\Requests\Usina\UpdateUsinaStageRequest;
use App\Models\Usina\UsinaSolar;
use App\Services\Board\UsinaBoardService;
use App\Services\Usina\MoveUsinaStageService;
use Illuminate\Http\RedirectResponse;

class UsinaStageController extends Controller
{
    public function update(UpdateUsinaStageRequest $request, UsinaSolar $usina, MoveUsinaStageService $service): RedirectResponse
    {
        $stage = $request->validated('stage');
        $service->handle($usina, $stage);

        $label = collect(UsinaBoardService::stages())->firstWhere('value', $stage)['label'] ?? $stage;

        return redirect()->back()->with('success', "{$usina->usina_nome}: {$label}.");
    }
}
