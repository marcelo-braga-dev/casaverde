<?php

namespace App\Http\Controllers\Admin\Fatura;

use App\Http\Controllers\Controller;
use App\Models\Usina\Concessionaria;
use App\Services\Board\BillBoardService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BillBoardController extends Controller
{
    public function __invoke(Request $request, BillBoardService $service): Response
    {
        $filters = $request->only(['client_name', 'reference_month', 'reference_year', 'concessionaria_id']);

        return Inertia::render('Admin/Fatura/Board/Page', [
            'stages' => BillBoardService::stages(),
            'bills' => $service->cards($filters),
            'filters' => $filters,
            'concessionarias' => Concessionaria::query()->orderBy('nome')->get(['id', 'nome']),
            'stalledAfterDays' => BillBoardService::STALLED_AFTER_DAYS,
            'approvedVisibleDays' => BillBoardService::APPROVED_VISIBLE_DAYS,
        ]);
    }
}
