<?php

namespace App\Http\Controllers\Admin\Cobranca;

use App\Enums\Cobranca\CustomerChargeStatus;
use App\Http\Controllers\Controller;
use App\Models\Fatura\ConcessionaireBill;
use App\Services\Cobranca\GenerateCustomerChargeFromBillService;
use Illuminate\Http\Request;
use InvalidArgumentException;

class GenerateCustomerChargeFromBillController extends Controller
{
    public function store(
        Request $request,
        ConcessionaireBill $fatura,
        GenerateCustomerChargeFromBillService $service
    ) {
        $data = $request->validate([
            'charge_due_date' => ['nullable', 'date', 'after_or_equal:today'],
            'stay' => ['nullable', 'boolean'],
        ]);

        try {
            $charge = $service->handle($fatura, $data['charge_due_date'] ?? null);

            // O quadro de faturas gera a cobrança sem sair da tela.
            if ($request->boolean('stay')) {
                return redirect()->back()->with('success', "Cobrança #{$charge->id} gerada: ".CustomerChargeStatus::from($charge->status)->label().'.');
            }

            return redirect()
                ->route('admin.financeiro.cobrancas.show', $charge->id)
                ->with('success', 'Cobrança gerada com sucesso.');
        } catch (InvalidArgumentException $e) {
            return redirect()
                ->back()
                ->with('error', $e->getMessage());
        }
    }
}
