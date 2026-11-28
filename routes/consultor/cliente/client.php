<?php

use App\Http\Controllers\Admin\Cliente\ClientAccessInviteController;
use App\Http\Controllers\Admin\Cliente\ClientContactController;
use App\Http\Controllers\Admin\Cliente\ClientContractDataController;
use App\Http\Controllers\Admin\Cliente\ClientDiscountHistoryController;
use App\Http\Controllers\Admin\Cliente\ClientDiscountRuleController;
use App\Http\Controllers\Admin\Cliente\ClienteIdentidadeController;
use App\Http\Controllers\Admin\Cliente\ClientPipelineController;
use App\Http\Controllers\Admin\Cliente\ClientUsinaHistoryController;
use App\Http\Controllers\Admin\Cliente\ClientUsinaLinkController;
use App\Http\Controllers\Admin\Cliente\ConsumerUnitController;
use App\Http\Controllers\Admin\Cliente\ConvertClientProfileController;
use App\Http\Controllers\Admin\Fatura\ClientEmailImportSettingController;
use App\Http\Controllers\Admin\Usuarios\Cliente\ClienteController;
use Illuminate\Support\Facades\Route;

Route::name('user.')
    ->prefix('user')
    ->group(function () {

        Route::get('clientes-quadro', [ClientPipelineController::class, 'index'])
            ->name('cliente-quadro.index');

        Route::patch('clientes-quadro/{clientProfile}', [ClientPipelineController::class, 'update'])
            ->name('cliente-quadro.update');

        Route::resource('cliente', ClienteController::class);

        Route::post('cliente/{clientProfile}/converter', [ConvertClientProfileController::class, 'store'])
            ->name('cliente.convert');

        Route::post('cliente/{clientProfile}/invite', [ClientAccessInviteController::class, 'store'])
            ->name('cliente.invite');

        Route::post('cliente/{clientProfile}/usina', [ClientUsinaLinkController::class, 'store'])
            ->name('cliente.usina.store');

        Route::delete('cliente/{clientProfile}/usina/{link}', [ClientUsinaLinkController::class, 'destroy'])
            ->name('cliente.usina.destroy');

        Route::get('cliente/{clientProfile}/usina-history', [ClientUsinaHistoryController::class, 'index'])
            ->name('cliente.usina.history');

        Route::post('cliente/{clientProfile}/discount-rule', [ClientDiscountRuleController::class, 'store'])
            ->name('cliente.discount-rule.store');

        Route::get('cliente-user/{user}/contract-data', [ClientContractDataController::class, 'edit'])
            ->name('cliente.contract-data.edit');

        Route::put('cliente-user/{user}/contract-data', [ClientContractDataController::class, 'update'])
            ->name('cliente.contract-data.update');

        Route::get('cliente/{clientProfile}/discount-history', [ClientDiscountHistoryController::class, 'index'])
            ->name('cliente.discount.history');

        Route::get('cliente-user/{user}/contact', [ClientContactController::class, 'edit'])
            ->name('cliente.contact.edit');

        Route::put('cliente-user/{user}/contact', [ClientContactController::class, 'update'])
            ->name('cliente.contact.update');

        Route::post('/', [ClientEmailImportSettingController::class, 'store'])
            ->middleware('role:admin')
            ->name('cliente.email-import-setting.store');

        Route::put('cliente/{cliente}/identidade', [ClienteIdentidadeController::class, 'update'])
            ->name('cliente.identidade.update');

        // UCs (Unidades Consumidoras)
        Route::post('cliente/{clientProfile}/consumer-unit', [ConsumerUnitController::class, 'store'])
            ->name('cliente.consumer-unit.store');

        Route::put('cliente/{clientProfile}/consumer-unit/{consumerUnit}', [ConsumerUnitController::class, 'update'])
            ->name('cliente.consumer-unit.update');

        Route::delete('cliente/{clientProfile}/consumer-unit/{consumerUnit}', [ConsumerUnitController::class, 'destroy'])
            ->name('cliente.consumer-unit.destroy');
    });
