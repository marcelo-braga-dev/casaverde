<?php

namespace App\Repositories\Pagamento;

use App\Enums\Cobranca\CustomerChargeStatus;
use App\Enums\Pagamento\PaymentSlipStatus;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Pagamento\PaymentSlip;

class PaymentSlipRepository
{
    public function queryList(array $filters = [])
    {
        $query = PaymentSlip::query()
            ->whereHas('charge', fn ($q) => $q->somenteMinhasCobrancas())
            ->with(['charge.clientProfile', 'providerAccount'])
            ->orderByDesc('id');

        // "active" agrupa os status técnicos em que o cliente ainda pode pagar (pendente/gerado).
        if (($filters['status'] ?? null) === 'active') {
            $query->active();
        } elseif (! empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['due_month'])) {
            $query->whereMonth('due_date', (int) $filters['due_month']);
        }

        if (! empty($filters['due_year'])) {
            $query->whereYear('due_date', (int) $filters['due_year']);
        }

        if (! empty($filters['provider'])) {
            $query->where('provider', $filters['provider']);
        }

        if (! empty($filters['payment_method'])) {
            $query->where('payment_method', $filters['payment_method']);
        }

        if (! empty($filters['due_date_start'])) {
            $query->whereDate('due_date', '>=', $filters['due_date_start']);
        }

        if (! empty($filters['due_date_end'])) {
            $query->whereDate('due_date', '<=', $filters['due_date_end']);
        }

        if (! empty($filters['client_name'])) {
            $name = $filters['client_name'];

            $query->whereHas('charge.clientProfile', function ($q) use ($name) {
                $q->where('nome', 'like', "%{$name}%")
                    ->orWhere('razao_social', 'like', "%{$name}%")
                    ->orWhere('nome_fantasia', 'like', "%{$name}%");
            });
        }

        return $query;
    }

    // Resumo da visão Boletos e Pix: recebido no mês, aguardando pagamento e cobranças que
    // ficaram sem forma de pagar (boleto/Pix vencido ou com falha, sem um novo no lugar).
    public function summary(): array
    {
        $base = fn () => PaymentSlip::query()->whereHas('charge', fn ($q) => $q->somenteMinhasCobrancas());

        $paidThisMonth = $base()
            ->where('status', PaymentSlipStatus::PAID->value)
            ->whereBetween('paid_at', [now()->startOfMonth(), now()->endOfMonth()])
            ->selectRaw('payment_method, count(*) as total, sum(amount) as amount')
            ->groupBy('payment_method')
            ->get()
            ->keyBy('payment_method');

        $awaiting = $base()->active()->selectRaw('count(*) as total, sum(amount) as amount')->first();

        $needsNewSlip = CustomerCharge::query()
            ->somenteMinhasCobrancas()
            ->whereIn('status', CustomerChargeStatus::payableValues())
            ->whereDoesntHave('paymentSlips', fn ($q) => $q->active())
            ->whereHas('paymentSlips', fn ($q) => $q->whereIn('status', [PaymentSlipStatus::EXPIRED->value, PaymentSlipStatus::FAILED->value]))
            ->count();

        return [
            'received_pix' => (float) ($paidThisMonth['pix']->amount ?? 0),
            'received_pix_count' => (int) ($paidThisMonth['pix']->total ?? 0),
            'received_boleto' => (float) ($paidThisMonth['boleto']->amount ?? 0),
            'received_boleto_count' => (int) ($paidThisMonth['boleto']->total ?? 0),
            'awaiting_amount' => (float) ($awaiting->amount ?? 0),
            'awaiting_count' => (int) ($awaiting->total ?? 0),
            'needs_new_slip' => $needsNewSlip,
        ];
    }

    public function paginate(array $filters = [], int $perPage = 20)
    {
        return $this->queryList($filters)->paginate($perPage)->withQueryString();
    }
}
