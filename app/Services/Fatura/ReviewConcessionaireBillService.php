<?php

namespace App\Services\Fatura;

use App\Models\Fatura\ConcessionaireBill;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class ReviewConcessionaireBillService
{
    public function __construct(
        private readonly ValidateConcessionaireBillService $validateConcessionaireBillService
    ) {}

    public function handle(ConcessionaireBill $bill, array $data): ConcessionaireBill
    {
        // A cobrança é uma foto da fatura no momento da aprovação: corrigir a fatura depois
        // deixava os dois divergentes. Cancelada a cobrança, a fatura corrigida gera outra pela tela.
        $charge = $bill->customerCharge()->first();

        if ($charge) {
            throw new InvalidArgumentException("Esta fatura já gerou a cobrança #{$charge->id}. Para corrigir a fatura, cancele a cobrança escolhendo \"Cancelar para corrigir a fatura\" e, depois de salvar a correção, gere a nova cobrança pela fatura.");
        }

        return DB::transaction(function () use ($bill, $data) {
            $referenceMonth = $this->nullableInteger($data['reference_month'] ?? null);
            $referenceYear = $this->nullableInteger($data['reference_year'] ?? null);

            $referenceLabel = $this->nullableString($data['reference_label'] ?? null);

            if ($referenceMonth && $referenceYear) {
                $referenceLabel = sprintf('%02d/%04d', $referenceMonth, $referenceYear);
            }

            $bill->forceFill([
                'consumer_unit_id' => array_key_exists('consumer_unit_id', $data)
                    ? $this->nullableInteger($data['consumer_unit_id'])
                    : $bill->consumer_unit_id,
                'usina_id' => $data['usina_id'] ?? null,
                'concessionaria_id' => $data['concessionaria_id'] ?? $bill->concessionaria_id,

                'nome' => $this->nullableString($data['nome'] ?? null),
                'unidade_consumidora' => $this->onlyNumbersOrNull($data['unidade_consumidora'] ?? null),
                'numero_instalacao' => $this->nullableString($data['numero_instalacao'] ?? null),

                'reference_month' => $referenceMonth,
                'reference_year' => $referenceYear,
                'reference_label' => $referenceLabel,

                'vencimento' => $data['vencimento'] ?? null,
                'valor_total' => self::nullableDecimal($data['valor_total'] ?? null),
                'consumo_kwh' => self::nullableDecimal($data['consumo_kwh'] ?? null),

                'injected_energy_kwh' => self::nullableDecimal($data['injected_energy_kwh'] ?? null),
                'injected_energy_amount' => self::nullableDecimal($data['injected_energy_amount'] ?? null),
                'injected_consumption_kwh' => self::nullableDecimal($data['injected_consumption_kwh'] ?? null),
                'injected_consumption_amount' => self::nullableDecimal($data['injected_consumption_amount'] ?? null),
                'injected_consumption_discount_percent' => $this->nullablePercent($data['injected_consumption_discount_percent'] ?? null),

                'notes' => $data['notes'] ?? null,
                'review_notes' => $data['review_notes'] ?? null,

                'reviewed_by_user_id' => auth()->id(),
                'reviewed_by_id' => auth()->id(),
                'reviewed_at' => now(),
            ])->save();

            $bill = $bill->fresh();

            $this->validateConcessionaireBillService->handle($bill);

            return $bill->fresh();
        });
    }

    private function nullableString(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }

    private function onlyNumbersOrNull(mixed $value): ?string
    {
        $value = $this->nullableString($value);

        if ($value === null) {
            return null;
        }

        $numbers = preg_replace('/\D+/', '', $value);

        if ($numbers === '' || $numbers === '0') {
            return null;
        }

        return $numbers;
    }

    private function nullableInteger(mixed $value): ?int
    {
        if ($value === null || $value === '') {
            return null;
        }

        return (int) $value;
    }

    public static function nullableDecimal(mixed $value): ?float
    {
        $number = self::parseDecimalString($value);

        return $number === null || $number <= 0 ? null : $number;
    }

    private function nullablePercent(mixed $value): ?float
    {
        $number = self::parseDecimalString($value);

        return $number === null ? null : min(100, max(0, $number));
    }

    private static function parseDecimalString(mixed $value): ?float
    {
        if ($value === null || $value === '') {
            return null;
        }

        if (is_string($value)) {
            $value = trim($value);
            $value = str_replace(['R$', ' '], '', $value);

            $hasComma = str_contains($value, ',');
            $hasDot = str_contains($value, '.');

            if ($hasComma && $hasDot) {
                $value = str_replace('.', '', $value);
                $value = str_replace(',', '.', $value);
            } elseif ($hasComma) {
                $value = str_replace(',', '.', $value);
            }
        }

        if (! is_numeric($value)) {
            return null;
        }

        return (float) $value;
    }
}
