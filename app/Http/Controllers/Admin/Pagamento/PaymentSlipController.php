<?php

namespace App\Http\Controllers\Admin\Pagamento;

use App\Http\Controllers\Controller;
use App\Models\Pagamento\PaymentSlip;
use App\Repositories\Pagamento\PaymentSlipRepository;
use Illuminate\Http\Request;
use Inertia\Inertia;

class PaymentSlipController extends Controller
{
    public function index(Request $request, PaymentSlipRepository $repository)
    {
        $filters = $request->only([
            'status',
            'payment_method',
            'client_name',
            'due_month',
            'due_year',
        ]);

        return Inertia::render('Admin/Financeiro/Pagamento/Index/Page', [
            'payments' => $repository->paginate($filters, 20),
            'filters' => $filters,
            'summary' => $repository->summary(),
        ]);
    }

    public function show(PaymentSlip $pagamento)
    {
        $this->authorize('view', $pagamento->charge);

        return Inertia::render('Admin/Financeiro/Pagamento/Show/Page', [
            'payment' => $pagamento->load([
                'charge.clientProfile',
                'charge.usina',
                'charge.concessionaria',
                'providerAccount',
                'transactions',
            ]),
        ]);
    }
}
