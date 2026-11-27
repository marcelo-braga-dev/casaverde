<?php

namespace App\Http\Controllers\Auth\Ferramentas\Whatsapp;

use App\Http\Controllers\Controller;
use Inertia\Inertia;

// Prévia da integração com o WhatsApp Business: conversas fictícias, sem dados reais.
class WhatsappFerramentaController extends Controller
{
    public function index()
    {
        return Inertia::render('Auth/Ferramentas/Whatsapp/Chat/Page');
    }
}
