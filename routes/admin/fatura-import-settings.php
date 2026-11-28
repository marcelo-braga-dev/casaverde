<?php

use App\Http\Controllers\Admin\Fatura\ImportHistoryController;
use Illuminate\Support\Facades\Route;

// A configuração de importação por e-mail é feita na ficha do cliente
// (consultor.user.cliente.email-import-setting.store).
Route::name('import-history.')
    ->prefix('import-history')
    ->middleware('role:admin')
    ->group(function () {
        Route::get('/', [ImportHistoryController::class, 'index'])->name('index');
        Route::post('/trigger', [ImportHistoryController::class, 'trigger'])->name('trigger');
        Route::get('/{run}', [ImportHistoryController::class, 'show'])->name('show');
        Route::get('/email/{email}/pdf', [ImportHistoryController::class, 'pdf'])->name('email.pdf');
    });
