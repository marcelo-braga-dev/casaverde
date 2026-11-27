<?php

namespace App\Http\Controllers\Admin\Pagamento;

use App\Exceptions\Payments\PaymentProviderException;
use App\Http\Controllers\Controller;
use App\Models\Cobranca\CustomerCharge;
use App\Services\Pagamento\GeneratePaymentSlipService;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use InvalidArgumentException;
use RuntimeException;

class GeneratePaymentSlipController extends Controller
{
    public function store(Request $request, CustomerCharge $cobranca, GeneratePaymentSlipService $service)
    {
        $this->authorize('update', $cobranca);

        $validated = $request->validate([
            'provider' => ['nullable', Rule::in(['mercado_pago'])],
            'payment_method' => ['nullable', Rule::in(['boleto', 'pix'])],
            'stay' => ['nullable', 'boolean'],
        ]);

        $provider = $validated['provider'] ?? 'mercado_pago';
        // O Mercado Pago não gera boleto e Pix no mesmo pedido; sem escolha explícita, o Pix
        // é o padrão por ser mais rápido para o cliente.
        $paymentMethod = $validated['payment_method'] ?? 'pix';

        try {
            $slip = $service->handle($cobranca, $provider, $paymentMethod);

            // Quadro e painel lateral geram sem sair da tela.
            if ($request->boolean('stay')) {
                return redirect()->back()->with('success', ($paymentMethod === 'boleto' ? 'Boleto' : 'Pix').' gerado com sucesso.');
            }

            return redirect()
                ->route('admin.financeiro.pagamentos.show', $slip->id)
                ->with('success', 'Pagamento gerado com sucesso.');
        } catch (PaymentProviderException) {
            return redirect()
                ->back()
                ->with('error', 'Não foi possível gerar o pagamento junto ao provedor. Veja as tentativas anteriores no painel da cobrança (Cobranças → Boletos e Pix) ou tente novamente.');
        } catch (InvalidArgumentException|RuntimeException $e) {
            return redirect()
                ->back()
                ->with('error', $e->getMessage());
        } catch (ModelNotFoundException) {
            return redirect()
                ->back()
                ->with('error', "Nenhuma conta de pagamento ativa configurada para o provider \"{$provider}\".");
        }
    }
}
