<?php

namespace App\Http\Controllers\Admin\Cobranca;

use App\Enums\Cobranca\ChargeCancelMode;
use App\Http\Controllers\Controller;
use App\Http\Requests\Cobranca\CancelCustomerChargeRequest;
use App\Models\Cobranca\CustomerCharge;
use App\Services\Cobranca\CancelCustomerChargeService;
use InvalidArgumentException;

class CancelCustomerChargeController extends Controller
{
    public function store(
        CustomerCharge $cobranca,
        CancelCustomerChargeRequest $request,
        CancelCustomerChargeService $service
    ) {
        $this->authorize('update', $cobranca);

        try {
            $mode = ChargeCancelMode::tryFrom((string) $request->validated('mode')) ?? ChargeCancelMode::CorrectBill;
            $result = $service->handle($cobranca, $request->validated('reason'), $mode);

            if ($result->isNot($cobranca)) {
                // No quadro (stay) fica na tela; no detalhe vai para a cobrança nova.
                return ($request->boolean('stay') ? redirect()->back() : redirect()->route('admin.financeiro.cobrancas.show', $result))
                    ->with('success', "Cobrança cancelada. Nova cobrança #{$result->id} gerada a partir da fatura".($result->isDraft() ? ' (em rascunho: o vencimento da fatura já passou).' : '.'));
            }

            return redirect()
                ->back()
                ->with('success', match (true) {
                    ! $cobranca->concessionaire_bill_id => 'Cobrança cancelada com sucesso.',
                    $mode === ChargeCancelMode::Waive => 'Cobrança cancelada. A fatura foi marcada para não ser cobrada.',
                    default => 'Cobrança cancelada. A fatura está liberada para correção; depois, gere a nova cobrança pela fatura.',
                });
        } catch (InvalidArgumentException $e) {
            return redirect()
                ->back()
                ->with('error', $e->getMessage());
        }
    }
}
