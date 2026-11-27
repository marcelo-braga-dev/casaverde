<?php

use App\Http\Controllers\Admin\Usina\AdminUsinaGenerationRecordController;
use App\Http\Controllers\Admin\Usina\AdminUsinaOnboardingController;
use Illuminate\Support\Facades\Route;

// Usinas é um item só no menu (consultor.producer.usinas.index); aqui ficam as visões do admin
// (Quadro de onboarding e Geração). A antiga Gestão de Energia foi incorporada à lista.
Route::prefix('usinas')
    ->name('usinas.')
    ->group(function () {
        Route::redirect('/gestao', '/consultor/producer/usinas')->name('management');

        Route::get('/geracao', [AdminUsinaGenerationRecordController::class, 'index'])
            ->name('generation.index');

        Route::post('/geracao', [AdminUsinaGenerationRecordController::class, 'store'])
            ->name('generation.store');

        Route::get('/onboarding', [AdminUsinaOnboardingController::class, 'index'])
            ->name('onboarding.index');

        Route::patch('/onboarding/{usina}', [AdminUsinaOnboardingController::class, 'update'])
            ->name('onboarding.update');
    });
