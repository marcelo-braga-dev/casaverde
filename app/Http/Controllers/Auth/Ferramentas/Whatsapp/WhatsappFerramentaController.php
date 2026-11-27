<?php

namespace App\Http\Controllers\Auth\Ferramentas\Whatsapp;

use App\Http\Controllers\Controller;
use App\Services\WhatsApp\WhatsAppWorkspaceService;
use Illuminate\Http\Request;
use Inertia\Inertia;

class WhatsappFerramentaController extends Controller
{
    public function index(Request $request, WhatsAppWorkspaceService $service)
    {
        return Inertia::render('Auth/Ferramentas/Whatsapp/Chat/Page', $service->build($request->user()));
    }
}
