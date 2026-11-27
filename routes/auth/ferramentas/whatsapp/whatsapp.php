<?php

use App\Http\Controllers\Auth\Ferramentas\Whatsapp\ChatbotWhatsappController;
use App\Http\Controllers\Auth\Ferramentas\Whatsapp\WhatsappFerramentaController;
use App\Http\Controllers\Auth\Ferramentas\Whatsapp\WhatsappSendCenterController;
use Illuminate\Support\Facades\Route;

Route::name('auth.ferramentas.whatsapp.')
    ->prefix('ferramentas/whatsapp')
    ->group(function () {
        Route::get('envios', [WhatsappSendCenterController::class, 'index'])->name('envios.index');
        Route::resource('chat', WhatsappFerramentaController::class)->only(['index']);
        Route::resource('chatbot', ChatbotWhatsappController::class)->only(['index']);
    });
