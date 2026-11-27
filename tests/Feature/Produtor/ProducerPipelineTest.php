<?php

use App\Models\Produtor\ProducerProfile;
use App\Models\Users\User;
use App\Models\Usina\UsinaSolar;
use Inertia\Testing\AssertableInertia as Assert;

describe('Quadro de status dos produtores', function () {

    beforeEach(function () {
        $this->admin = User::factory()->admin()->create();
        $this->consultor = User::factory()->consultor()->create();
        $this->otherConsultor = User::factory()->consultor()->create();
    });

    it('shows only the consultor own producers', function () {
        $mine = ProducerProfile::factory()->create(['consultor_user_id' => $this->consultor->id]);
        ProducerProfile::factory()->create(['consultor_user_id' => $this->otherConsultor->id]);

        $this->actingAs($this->consultor)
            ->get(route('consultor.producer.quadro.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Consultor/Producer/Pipeline/Page')
                ->has('stages', 7)
                ->has('producers', 1)
                ->where('producers.0.id', $mine->id)
                ->where('consultores', []));
    });

    it('sums the power of the producer usinas', function () {
        $producer = ProducerProfile::factory()->active()->create(['consultor_user_id' => $this->consultor->id]);
        UsinaSolar::factory()->create(['producer_profile_id' => $producer->id, 'potencia_usina' => 75]);
        UsinaSolar::factory()->create(['producer_profile_id' => $producer->id, 'potencia_usina' => 25]);

        $this->actingAs($this->admin)
            ->get(route('consultor.producer.quadro.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('producers.0.usinas_count', 2)
                ->where('producers.0.potencia_kwp', 100));
    });

    it('moves a producer and keeps is_active_producer in sync', function () {
        $producer = ProducerProfile::factory()->create(['consultor_user_id' => $this->consultor->id]);

        $this->actingAs($this->consultor)
            ->patch(route('consultor.producer.quadro.update', $producer), ['status' => 'ativo'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $producer->refresh();
        expect($producer->status)->toBe('ativo')
            ->and($producer->is_active_producer)->toBeTrue()
            ->and($producer->activated_at)->not->toBeNull()
            ->and($producer->status_changed_at)->not->toBeNull();

        $this->actingAs($this->consultor)
            ->patch(route('consultor.producer.quadro.update', $producer), ['status' => 'cancelado']);

        expect($producer->refresh()->is_active_producer)->toBeFalse();
    });

    it('forbids moving a producer from another portfolio', function () {
        $producer = ProducerProfile::factory()->create(['consultor_user_id' => $this->otherConsultor->id]);

        $this->actingAs($this->consultor)
            ->patch(route('consultor.producer.quadro.update', $producer), ['status' => 'ativo'])
            ->assertForbidden();

        expect($producer->refresh()->status)->toBe('prospect');
    });

    it('rejects an unknown status', function () {
        $producer = ProducerProfile::factory()->create(['consultor_user_id' => $this->consultor->id]);

        $this->actingAs($this->admin)
            ->patch(route('consultor.producer.quadro.update', $producer), ['status' => 'qualquer'])
            ->assertSessionHasErrors('status');
    });
});
