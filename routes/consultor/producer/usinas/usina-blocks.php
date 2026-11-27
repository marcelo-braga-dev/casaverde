<?php

use App\Http\Controllers\Admin\Usina\UsinaBlockController;
use Illuminate\Support\Facades\Route;

Route::name('producer.usina-blocks.')
    ->prefix('producer/usina-blocks')
    ->group(function () {
        Route::get('/', [UsinaBlockController::class, 'index'])->name('index');
        Route::post('/', [UsinaBlockController::class, 'store'])->name('store');
        Route::get('/{usinaBlock}', [UsinaBlockController::class, 'show'])->name('show');
        Route::put('/{usinaBlock}', [UsinaBlockController::class, 'update'])->name('update');
    });
