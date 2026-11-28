<?php

namespace App\Services\Fatura;

use App\Models\Alert\OperationalAlert;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Fatura\ConcessionaireBill;
use App\Models\Fatura\ImportedConcessionaireEmail;
use App\Services\Pagamento\CancelPaymentSlipService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use InvalidArgumentException;
use RuntimeException;

class DeleteConcessionaireBillService
{
    public function __construct(
        private readonly CancelPaymentSlipService $cancelPaymentSlipService,
    ) {}

    /**
     * Exclui definitivamente a fatura e todos os registros vinculados:
     * pendências, cobranças, boletos, transações de pagamento (via cascade no banco),
     * alertas operacionais, histórico de importação e o PDF armazenado em disco.
     */
    public function handle(ConcessionaireBill $bill): void
    {
        $charges = $bill->charges()->get();

        if ($charges->contains(fn ($charge) => $charge->isPaid())) {
            throw new RuntimeException('Não é possível excluir uma fatura com cobrança já paga.');
        }

        // O cascade apagava o boleto/Pix só aqui: no Mercado Pago ele seguia pagável e o
        // dinheiro entraria sem registro. Fora da transação, por serem chamadas HTTP.
        try {
            $charges->each(fn ($charge) => $this->cancelPaymentSlipService->cancelActiveSlipsOf($charge));
        } catch (InvalidArgumentException $e) {
            throw new RuntimeException('Não foi possível cancelar o boleto/Pix da cobrança desta fatura: '.$e->getMessage());
        }

        $pdfDisk = $bill->pdf_disk ?: 'local';
        $pdfPath = $bill->pdf_path;

        DB::transaction(function () use ($bill, $charges) {
            OperationalAlert::query()
                ->where(fn ($q) => $q
                    ->where('alertable_type', ConcessionaireBill::class)
                    ->where('alertable_id', $bill->id))
                ->orWhere(fn ($q) => $q
                    ->where('alertable_type', CustomerCharge::class)
                    ->whereIn('alertable_id', $charges->modelKeys()))
                ->delete();

            ImportedConcessionaireEmail::query()
                ->where('concessionaire_bill_id', $bill->id)
                ->delete();

            $bill->delete();
        });

        // Só depois do commit: antes, uma falha no banco deixava a fatura sem o PDF.
        if ($pdfPath) {
            Storage::disk($pdfDisk)->delete($pdfPath);
        }
    }
}
