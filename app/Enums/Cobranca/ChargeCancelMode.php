<?php

namespace App\Enums\Cobranca;

// O que acontece com a fatura de concessionária quando a cobrança gerada dela é cancelada.
enum ChargeCancelMode: string
{
    // Cancela e gera outra cobrança na hora, com os dados atuais da fatura.
    case Reissue = 'reissue';

    // Cancela e libera a fatura para correção; a nova cobrança é gerada pela fatura depois.
    case CorrectBill = 'correct_bill';

    // Cancela em definitivo: a fatura fica marcada como "não cobrar".
    case Waive = 'waive';

    public function label(): string
    {
        return match ($this) {
            self::Reissue => 'Cancelar e gerar nova cobrança agora',
            self::CorrectBill => 'Cancelar para corrigir a fatura',
            self::Waive => 'Cancelar definitivamente (não cobrar esta fatura)',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::Reissue => 'Uma nova cobrança é gerada na hora com os dados atuais da fatura (fica em rascunho se o vencimento já passou).',
            self::CorrectBill => 'A fatura fica liberada para edição. Depois de corrigir, use "Gerar cobrança" na fatura.',
            self::Waive => 'A fatura deixa de ser cobrada e sai das pendências. Dá para gerar a cobrança depois pela fatura, se preciso.',
        };
    }

    public static function options(): array
    {
        return array_map(fn (self $mode) => [
            'value' => $mode->value,
            'label' => $mode->label(),
            'description' => $mode->description(),
        ], self::cases());
    }
}
