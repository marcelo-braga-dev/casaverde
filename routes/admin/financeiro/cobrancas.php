<?php

use App\Http\Controllers\Admin\Cobranca\ApproveCustomerChargeController;
use App\Http\Controllers\Admin\Cobranca\CancelCustomerChargeController;
use App\Http\Controllers\Admin\Cobranca\ChargeBoardController;
use App\Http\Controllers\Admin\Cobranca\ChargePanelController;
use App\Http\Controllers\Admin\Cobranca\CustomerChargeAdjustmentController;
use App\Http\Controllers\Admin\Cobranca\CustomerChargeController;
use App\Http\Controllers\Admin\Cobranca\GenerateCustomerChargeFromBillController;
use App\Http\Controllers\Admin\Cobranca\MarkCustomerChargeAsOverdueController;
use App\Http\Controllers\Admin\Cobranca\MarkCustomerChargeAsPaidController;
use App\Http\Controllers\Admin\Cobranca\OpenCustomerChargesController;
use App\Http\Controllers\Admin\Cobranca\UpdateCustomerChargeDueDateController;
use Illuminate\Support\Facades\Route;

Route::name('financeiro.cobrancas.')
    ->prefix('financeiro/cobrancas')
    ->group(function () {
        Route::get('/', [CustomerChargeController::class, 'index'])->name('index');
        Route::get('/quadro', ChargeBoardController::class)->name('quadro');
        Route::post('/abrir-em-lote', [OpenCustomerChargesController::class, 'store'])->name('open-batch');
        Route::get('/{cobranca}', [CustomerChargeController::class, 'show'])->name('show');
        Route::get('/{cobranca}/painel', ChargePanelController::class)->name('painel');

        Route::post('/gerar-da-fatura/{fatura}', [GenerateCustomerChargeFromBillController::class, 'store'])
            ->middleware('role:admin')
            ->name('generate-from-bill');

        Route::post('/{cobranca}/approve', [ApproveCustomerChargeController::class, 'store'])
            ->name('approve');

        Route::post('/{cobranca}/cancel', [CancelCustomerChargeController::class, 'store'])
            ->name('cancel');

        Route::post('/{cobranca}/mark-paid', [MarkCustomerChargeAsPaidController::class, 'store'])
            ->name('mark-paid');

        Route::post('/{cobranca}/mark-overdue', [MarkCustomerChargeAsOverdueController::class, 'store'])
            ->name('mark-overdue');

        Route::post('/{cobranca}/adjustments', [CustomerChargeAdjustmentController::class, 'store'])
            ->name('adjustments.store');

        Route::put('/{cobranca}/due-date', [UpdateCustomerChargeDueDateController::class, 'update'])
            ->name('update-due-date');
    });
