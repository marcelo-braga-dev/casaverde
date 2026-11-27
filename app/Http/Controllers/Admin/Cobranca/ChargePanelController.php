<?php

namespace App\Http\Controllers\Admin\Cobranca;

use App\Http\Controllers\Controller;
use App\Models\Cobranca\CustomerCharge;
use App\Services\Cobranca\ChargePanelService;
use Illuminate\Http\JsonResponse;

class ChargePanelController extends Controller
{
    public function __invoke(CustomerCharge $cobranca, ChargePanelService $service): JsonResponse
    {
        $this->authorize('view', $cobranca);

        return response()->json($service->build($cobranca));
    }
}
