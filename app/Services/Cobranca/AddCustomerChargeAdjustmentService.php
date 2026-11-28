<?php

namespace App\Services\Cobranca;

use App\Models\Cobranca\CustomerCharge;
use App\Models\Cobranca\CustomerChargeAdjustment;
use App\Models\Cobranca\CustomerChargeHistory;
use App\Services\Pagamento\ReissuePaymentSlipService;
use InvalidArgumentException;

class AddCustomerChargeAdjustmentService
{
    public function __construct(
        private readonly RecalculateCustomerChargeService $recalculateService,
        private readonly ReissuePaymentSlipService $reissuePaymentSlipService,
    ) {}

    public function handle(CustomerCharge $charge, array $data, ?int $userId): CustomerCharge
    {
        if ($charge->isFinal()) {
            throw new InvalidArgumentException('Não é possível ajustar o valor de uma cobrança paga ou cancelada.');
        }

        $amount = round((float) $data['amount'], 2);
        $isDiscount = $data['type'] === 'discount';

        // Cobrança em aberto zerada não tem boleto possível: quem quer perdoar o valor cancela.
        if ($isDiscount && ! $charge->isDraft() && round((float) $charge->final_amount - $amount, 2) <= 0) {
            throw new InvalidArgumentException('O desconto zera a cobrança. Para não cobrar o cliente, cancele a cobrança.');
        }

        $oldAmount = (float) $charge->final_amount;

        $this->reissuePaymentSlipService->applyChange($charge, function () use ($charge, $data, $userId, $amount, $isDiscount, $oldAmount) {
            CustomerChargeAdjustment::create([
                'customer_charge_id' => $charge->id,
                'created_by_user_id' => $userId,
                ...$data,
            ]);

            $charge = $this->recalculateService->handle($charge);

            CustomerChargeHistory::log(
                $charge,
                $isDiscount ? 'discount_added' : 'addition_added',
                sprintf(
                    '%s de R$ %s%s. Valor: R$ %s → R$ %s.',
                    $isDiscount ? 'Desconto' : 'Acréscimo',
                    number_format($amount, 2, ',', '.'),
                    filled($data['description'] ?? null) ? " ({$data['description']})" : '',
                    number_format($oldAmount, 2, ',', '.'),
                    number_format((float) $charge->final_amount, 2, ',', '.'),
                ),
            );
        });

        return $charge->fresh();
    }
}
