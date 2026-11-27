<?php

namespace App\Http\Controllers\Admin\Pagamento;

use App\Enums\Cobranca\CustomerChargeStatus;
use App\Http\Controllers\Controller;
use App\Models\Cobranca\CustomerCharge;
use App\Services\Pagamento\GeneratePaymentSlipService;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Throwable;

// Gera Pix/boleto para várias cobranças de uma vez (quadro de cobranças). Continua sendo uma
// ação manual: só roda quando alguém escolhe as cobranças e confirma.
class GeneratePaymentSlipsBatchController extends Controller
{
    public function store(Request $request, GeneratePaymentSlipService $service)
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['integer'],
            'payment_method' => ['required', Rule::in(['pix', 'boleto'])],
        ]);

        $charges = CustomerCharge::query()
            ->somenteMinhasCobrancas()
            ->whereIn('id', $data['ids'])
            ->whereIn('status', CustomerChargeStatus::payableValues())
            ->get();

        $generated = 0;
        $skipped = [];

        foreach ($charges as $charge) {
            if ($request->user()->cannot('update', $charge)) {
                continue;
            }

            try {
                $service->handle($charge, 'mercado_pago', $data['payment_method']);
                $generated++;
            } catch (ModelNotFoundException) {
                return redirect()->back()->with('error', 'Nenhuma conta do Mercado Pago ativa configurada.');
            } catch (Throwable $e) {
                $skipped[$charge->id] = $e->getMessage();
            }
        }

        $label = $data['payment_method'] === 'boleto' ? 'boleto(s)' : 'Pix';
        $message = "{$generated} {$label} gerado(s).";

        if ($skipped !== []) {
            $message .= ' '.count($skipped).' não gerado(s): '
                .collect($skipped)->map(fn ($reason, $id) => "#{$id} — {$reason}")->implode(' | ');
        }

        return redirect()->back()->with($generated > 0 ? 'success' : 'error', $message);
    }
}
