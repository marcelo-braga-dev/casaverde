<?php

use App\Models\Cliente\ClientProfile;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Users\User;
use App\Models\WhatsApp\WhatsAppMessageTemplate;
use Inertia\Testing\AssertableInertia as Assert;

describe('Central do WhatsApp', function () {

    beforeEach(function () {
        $this->consultor = User::factory()->consultor()->create();
        WhatsAppMessageTemplate::query()->create([
            'key' => 'fatura_vencida',
            'name' => 'Fatura vencida',
            'category' => 'Financeiro',
            'message' => 'Olá {{cliente_nome}}, a fatura de {{mes_referencia}} venceu.',
            'available_variables' => ['cliente_nome', 'mes_referencia'],
            'is_active' => true,
        ]);
    });

    it('queues only overdue charges from the consultor portfolio, with the template filled in', function () {
        $mine = ClientProfile::factory()->create(['consultor_user_id' => $this->consultor->id, 'nome' => 'Helena Martins']);
        CustomerCharge::factory()->overdue()->create(['client_profile_id' => $mine->id, 'reference_label' => '10/2026', 'due_date' => now()->subDays(5)]);
        CustomerCharge::factory()->overdue()->create();

        $this->actingAs($this->consultor)
            ->get(route('auth.ferramentas.whatsapp.envios.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Auth/Ferramentas/Whatsapp/Envios/Page')
                ->has('queue', 1)
                ->where('queue.0.group', 'overdue')
                ->where('queue.0.template_key', 'fatura_vencida')
                ->where('queue.0.variables.cliente_nome', 'Helena')
                ->where('queue.0.variables.mes_referencia', '10/2026')
                ->has('contacts', 1)
                // A migration 2026_10_02 já cria o modelo "enviar_boleto".
                ->has('templates', 2));
    });

    it('preselects the contact passed by a board shortcut', function () {
        $client = ClientProfile::factory()->create(['consultor_user_id' => $this->consultor->id]);

        $this->actingAs($this->consultor)
            ->get(route('auth.ferramentas.whatsapp.envios.index', ['item' => 'charge-999', 'contato' => "cliente-{$client->id}"]))
            ->assertInertia(fn (Assert $page) => $page
                ->where('initialItem', 'charge-999')
                ->where('initialContact', "cliente-{$client->id}"));
    });

    it('opens the integration preview and the quick replies pages', function () {
        $this->actingAs($this->consultor)
            ->get(route('auth.ferramentas.whatsapp.chat.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Auth/Ferramentas/Whatsapp/Chat/Page')->missing('queue'));

        $this->actingAs($this->consultor)
            ->get(route('auth.ferramentas.whatsapp.chatbot.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('Auth/Ferramentas/Whatsapp/Chatbot/Page'));
    });
});
