<?php

use App\Http\Controllers\Admin\Produtor\ProducerFeeRuleController;
use App\Http\Controllers\Admin\Produtor\ProducerIdentidadeController;
use App\Http\Controllers\Admin\Produtor\ProducerPipelineController;
use App\Http\Controllers\Admin\Produtor\ProducerProfileController;
use Illuminate\Support\Facades\Route;

Route::name('producer.quadro.')
    ->prefix('producer/quadro')
    ->group(function () {
        Route::get('/', [ProducerPipelineController::class, 'index'])->name('index');
        Route::patch('/{producerProfile}', [ProducerPipelineController::class, 'update'])->name('update');
    });

Route::name('producer.profiles.')
    ->prefix('producer/profiles')
    ->group(function () {
        Route::get('/', [ProducerProfileController::class, 'index'])->name('index');
        Route::get('/create', [ProducerProfileController::class, 'create'])->name('create');
        Route::post('/', [ProducerProfileController::class, 'store'])->name('store');
        Route::get('/{producerProfile}', [ProducerProfileController::class, 'show'])->name('show');
        Route::get('/{producerProfile}/edit', [ProducerProfileController::class, 'edit'])->name('edit');
        Route::put('/{producerProfile}', [ProducerProfileController::class, 'update'])->name('update');
        Route::delete('/{producerProfile}', [ProducerProfileController::class, 'destroy'])->name('destroy');

        Route::put('/{producerProfile}/identidade', [ProducerIdentidadeController::class, 'update'])
            ->name('identidade.update');

        Route::put('/{producerProfile}/fee-rule', [ProducerFeeRuleController::class, 'update'])
            ->name('fee-rule.update');
    });
