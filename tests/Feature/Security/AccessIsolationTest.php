<?php

use App\Models\Cliente\ClientProfile;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Produtor\ProducerProfile;
use App\Models\Support\SupportTicket;
use App\Models\Users\User;
use App\Services\Pagamento\PaymentSlipExpiredAlertService;

describe('Access isolation between roles and portfolios', function () {

    beforeEach(function () {
        $this->consultor = User::factory()->consultor()->create();
        $this->otherConsultor = User::factory()->consultor()->create();
        $this->foreignClient = ClientProfile::factory()->create(['consultor_user_id' => $this->otherConsultor->id]);
    });

    it('keeps clientes and produtores out of the proposal tools but not out of profile/support', function (string $role) {
        $user = User::factory()->{$role}()->create();

        $this->actingAs($user)->getJson(route('consultor.propostas.pdf.produtor-layout'))->assertForbidden();
        $this->actingAs($user)->get(route('auth.perfil.usuario.index'))->assertOk();
        $this->actingAs($user)->get(route('support.tickets.index'))->assertOk();
    })->with(['cliente', 'produtor']);

    it('lets consultores generate proposal PDFs from their proposal pages', function () {
        $this->actingAs($this->consultor)->getJson(route('consultor.propostas.pdf.produtor-layout'))->assertOk();
    });

    it('keeps consultores out of company-wide admin areas', function (string $routeName) {
        $this->actingAs($this->consultor)->get(route($routeName))->assertForbidden();
    })->with([
        'admin.dashboard',
        'admin.settings.index',
        'admin.admin.config.geral.index',
        'admin.relatorios.financeiro',
        'admin.relatorios.executivo',
        'admin.relatorios.cobrancas',
        'admin.relatorios.pagamentos',
    ]);

    it('lets consultores reach their own allowed admin modules', function (string $routeName) {
        $this->actingAs($this->consultor)->get(route($routeName))->assertOk();
    })->with([
        'admin.financeiro.cobrancas.index',
        'admin.financeiro.pagamentos.index',
        'admin.operational-alerts.index',
        'admin.relatorios.clientes',
        'admin.relatorios.usinas',
    ]);

    it('forbids a consultor from changing a client of another portfolio', function () {
        $this->actingAs($this->consultor);

        $this->put(route('consultor.user.cliente.identidade.update', $this->foreignClient), ['nome' => 'Invasor'])->assertForbidden();
        $this->put(route('consultor.user.cliente.update', $this->foreignClient), ['nome' => 'Invasor'])->assertForbidden();
        $this->delete(route('consultor.user.cliente.destroy', $this->foreignClient))->assertForbidden();

        expect($this->foreignClient->fresh()->nome)->not->toBe('Invasor')
            ->and($this->foreignClient->fresh()->trashed())->toBeFalse();
    });

    it('forbids a consultor from changing a producer of another portfolio', function () {
        $producer = ProducerProfile::factory()->create(['consultor_user_id' => $this->otherConsultor->id]);

        $this->actingAs($this->consultor)
            ->put(route('consultor.producer.profiles.identidade.update', $producer), ['nome' => 'Invasor'])
            ->assertForbidden();
    });

    it('forbids a consultor from acting on charges and alerts of another portfolio', function () {
        $charge = CustomerCharge::factory()->create(['client_profile_id' => $this->foreignClient->id, 'status' => 'draft']);
        app(PaymentSlipExpiredAlertService::class)->notify($charge);
        $alert = $charge->operationalAlerts()->first();

        $this->actingAs($this->consultor);

        $this->post(route('admin.financeiro.cobrancas.approve', $charge))->assertForbidden();
        $this->post(route('admin.financeiro.cobrancas.mark-overdue', $charge))->assertForbidden();
        $this->put(route('admin.operational-alerts.resolve', $alert))->assertForbidden();
        $this->put(route('admin.operational-alerts.ignore', $alert))->assertForbidden();

        expect($charge->fresh()->status)->toBe('draft');
    });

    it('lets a consultor cancel only the support tickets they handle', function () {
        $cliente = User::factory()->cliente()->create();
        $ticket = SupportTicket::create([
            'title' => 'Boleto não chegou',
            'description' => 'Não recebi o boleto deste mês.',
            'category' => 'financeiro',
            'priority' => 'normal',
            'status' => 'novo',
            'opened_by_user_id' => $cliente->id,
            'consultor_user_id' => $this->otherConsultor->id,
        ]);

        $this->actingAs($this->consultor)
            ->post(route('support.tickets.cancel', $ticket))
            ->assertForbidden();

        expect($ticket->refresh()->status->value)->toBe('novo');
    });

    it('rejects a support ticket with a priority outside the allowed list', function () {
        $this->actingAs(User::factory()->cliente()->create())
            ->post(route('support.tickets.store'), [
                'title' => 'Problema no acesso',
                'description' => 'Não consigo ver minhas faturas.',
                'category' => 'acesso',
                'priority' => 'urgentissima',
            ])
            ->assertSessionHasErrors('priority');
    });

    it('logs out a blocked user who tries to open the support area', function () {
        $user = User::factory()->cliente()->create(['status' => '0']);

        $this->actingAs($user)
            ->get(route('support.tickets.index'))
            ->assertRedirect(route('login'));
    });
});

it('sends baseline security headers on web responses', function () {
    $this->get(route('login'))
        ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
});
