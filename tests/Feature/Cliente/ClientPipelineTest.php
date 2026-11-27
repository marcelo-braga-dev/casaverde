<?php

use App\Models\Cliente\ClientProfile;
use App\Models\Users\User;
use Inertia\Testing\AssertableInertia as Assert;

describe('Quadro de status dos clientes', function () {

    beforeEach(function () {
        $this->admin = User::factory()->admin()->create();
        $this->consultor = User::factory()->consultor()->create();
        $this->otherConsultor = User::factory()->consultor()->create();
    });

    it('shows only the consultor own clients', function () {
        $mine = ClientProfile::factory()->create(['consultor_user_id' => $this->consultor->id]);
        ClientProfile::factory()->create(['consultor_user_id' => $this->otherConsultor->id]);

        $this->actingAs($this->consultor)
            ->get(route('consultor.user.cliente-quadro.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Consultor/Cliente/Pipeline/Page')
                ->has('stages', 7)
                ->has('clients', 1)
                ->where('clients.0.id', $mine->id)
                ->where('consultores', []));
    });

    it('lets the admin see every client and filter by consultor', function () {
        ClientProfile::factory()->create(['consultor_user_id' => $this->consultor->id]);
        ClientProfile::factory()->create(['consultor_user_id' => $this->otherConsultor->id]);

        $this->actingAs($this->admin)
            ->get(route('consultor.user.cliente-quadro.index'))
            ->assertInertia(fn (Assert $page) => $page->has('clients', 2)->has('consultores', 2));

        $this->actingAs($this->admin)
            ->get(route('consultor.user.cliente-quadro.index', ['consultor_id' => $this->consultor->id]))
            ->assertInertia(fn (Assert $page) => $page->has('clients', 1));
    });

    it('hides clients cancelled long ago', function () {
        $old = ClientProfile::factory()->create(['consultor_user_id' => $this->consultor->id, 'status' => 'cancelado']);
        $old->forceFill(['status_changed_at' => now()->subDays(90)])->saveQuietly();
        ClientProfile::factory()->create(['consultor_user_id' => $this->consultor->id, 'status' => 'cancelado']);

        $this->actingAs($this->consultor)
            ->get(route('consultor.user.cliente-quadro.index'))
            ->assertInertia(fn (Assert $page) => $page->has('clients', 1));
    });

    it('moves a client and keeps is_active_client in sync', function () {
        $client = ClientProfile::factory()->create(['consultor_user_id' => $this->consultor->id]);

        $this->actingAs($this->consultor)
            ->patch(route('consultor.user.cliente-quadro.update', $client), ['status' => 'contrato_assinado'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $client->refresh();
        expect($client->status)->toBe('contrato_assinado')
            ->and($client->is_active_client)->toBeTrue()
            ->and($client->activated_at)->not->toBeNull()
            ->and($client->status_changed_at)->not->toBeNull();

        $this->actingAs($this->consultor)
            ->patch(route('consultor.user.cliente-quadro.update', $client), ['status' => 'cancelado']);

        expect($client->refresh()->is_active_client)->toBeFalse();
    });

    it('forbids moving a client from another portfolio', function () {
        $client = ClientProfile::factory()->create(['consultor_user_id' => $this->otherConsultor->id]);

        $this->actingAs($this->consultor)
            ->patch(route('consultor.user.cliente-quadro.update', $client), ['status' => 'proposta_emitida'])
            ->assertForbidden();

        expect($client->refresh()->status)->toBe('prospect');
    });

    it('flags clients stuck in a stage for too long', function () {
        $client = ClientProfile::factory()->create(['consultor_user_id' => $this->consultor->id, 'status' => 'proposta_emitida']);
        $client->forceFill(['status_changed_at' => now()->subDays(20)])->saveQuietly();

        $this->actingAs($this->consultor)
            ->get(route('consultor.user.cliente-quadro.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('clients.0.stalled', true)
                ->where('clients.0.days_in_stage', 20));
    });

    it('rejects an unknown status', function () {
        $client = ClientProfile::factory()->create(['consultor_user_id' => $this->consultor->id]);

        $this->actingAs($this->admin)
            ->patch(route('consultor.user.cliente-quadro.update', $client), ['status' => 'qualquer'])
            ->assertSessionHasErrors('status');
    });
});
