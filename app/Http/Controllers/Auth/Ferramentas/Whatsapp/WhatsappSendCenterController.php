<?php

namespace App\Http\Controllers\Auth\Ferramentas\Whatsapp;

use App\Http\Controllers\Controller;
use App\Services\WhatsApp\WhatsAppWorkspaceService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class WhatsappSendCenterController extends Controller
{
    public function index(Request $request, WhatsAppWorkspaceService $service)
    {
        return Inertia::render('Auth/Ferramentas/Whatsapp/Envios/Page', [
            ...$service->build($request->user()),
            // Links "Mensagem no WhatsApp" dos quadros abrem já selecionados: item da fila (charge-12)
            // ou, se ele não estiver na fila do dia, o contato (cliente-5).
            'initialItem' => $request->string('item')->limit(40, '')->value() ?: null,
            'initialContact' => $request->string('contato')->limit(40, '')->value() ?: null,
        ]);
    }
}
