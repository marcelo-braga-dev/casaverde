<?php

namespace App\Http\Controllers\Admin\Cobranca;

use App\Enums\Cobranca\ChargeCancelMode;
use App\Http\Controllers\Controller;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Users\User;
use App\Services\Board\ChargeBoardService;
use App\src\Roles\RoleUser;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ChargeBoardController extends Controller
{
    public function __invoke(Request $request, ChargeBoardService $service): Response
    {
        $this->authorize('viewAny', CustomerCharge::class);

        $filters = $request->only(['client_name', 'reference_month', 'reference_year', 'consultor_id']);

        return Inertia::render('Admin/Cobranca/Board/Page', [
            'stages' => ChargeBoardService::stages(),
            'charges' => $service->cards($filters),
            'filters' => $filters,
            'consultores' => $request->user()->role_id === RoleUser::$ADMIN
                ? User::query()->where('role_id', RoleUser::$CONSULTOR)->orderBy('name')->get(['id', 'name'])
                : [],
            'closedVisibleDays' => ChargeBoardService::CLOSED_VISIBLE_DAYS,
            'cancelModes' => ChargeCancelMode::options(),
        ]);
    }
}
