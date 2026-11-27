<?php

use App\Http\Controllers\Admin\Usina\AdminUsinaGenerationRecordController;
use Illuminate\Support\Facades\Route;

// Usinas é um item só no menu (consultor.producer.usinas.index, quadro único). Gestão de Energia,
// Onboarding e Geração foram incorporados ao quadro e à ficha da usina.
Route::prefix('usinas')
    ->name('usinas.')
    ->group(function () {
        Route::redirect('/gestao', '/consultor/producer/usinas')->name('management');

        // Geração é lançada no quadro de usinas e na ficha de cada usina; não há tela própria.
        Route::redirect('/geracao', '/consultor/producer/usinas')->name('generation.index');

        Route::post('/geracao', [AdminUsinaGenerationRecordController::class, 'store'])
            ->name('generation.store');

        // O quadro de onboarding virou o quadro único de usinas.
        Route::redirect('/onboarding', '/consultor/producer/usinas')->name('onboarding.index');
    });
