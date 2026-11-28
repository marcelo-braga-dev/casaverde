<?php

use App\Models\Cliente\ClientProfile;
use App\Models\Users\User;
use App\Models\Usina\Concessionaria;
use App\Services\Proposta\CreateCommercialProposalService;

describe('CreateCommercialProposalService', function () {

    beforeEach(function () {
        $this->consultor = User::factory()->consultor()->create();
        $this->actingAs($this->consultor);
        $this->concessionaria = Concessionaria::factory()->create();
    });

    function proposalData(array $overrides = []): array
    {
        return array_merge([
            'tipo_pessoa' => 'pf',
            'nome' => 'Joana Prospect',
            'cpf' => '52998224725',
            'email' => 'joana@example.com',
            'telefone' => '41999998888',
            'concessionaria_id' => test()->concessionaria->id,
            'media_consumo' => 400,
        ], $overrides);
    }

    it('creates the new client in the portfolio of who issued the proposal, with contact', function () {
        $result = app(CreateCommercialProposalService::class)->handle(proposalData());

        $client = $result['proposal']->clientProfile;

        expect($client->consultor_user_id)->toBe($this->consultor->id)
            ->and($client->contacts->email)->toBe('joana@example.com')
            ->and((string) $client->contacts->getRawOriginal('celular'))->toBe('41999998888')
            ->and($client->status)->toBe('proposta_emitida')
            ->and($result['client_already_exists'])->toBeFalse();
    });

    it('reuses the client already registered with the same CPF', function () {
        $existing = ClientProfile::factory()->create(['cpf' => '52998224725', 'consultor_user_id' => $this->consultor->id]);

        $result = app(CreateCommercialProposalService::class)->handle(proposalData());

        expect($result['proposal']->client_profile_id)->toBe($existing->id)
            ->and($result['client_already_exists'])->toBeTrue()
            ->and(ClientProfile::count())->toBe(1);
    });

    it('refuses a proposal for a client of another consultor', function () {
        $foreign = ClientProfile::factory()->create(['consultor_user_id' => User::factory()->consultor()->create()->id]);

        expect(fn () => app(CreateCommercialProposalService::class)->handle(proposalData(['client_profile_id' => $foreign->id])))
            ->toThrow(InvalidArgumentException::class);

        expect($foreign->proposals()->count())->toBe(0);
    });

    it('refuses to reuse a CPF registered in another portfolio', function () {
        ClientProfile::factory()->create(['cpf' => '52998224725', 'consultor_user_id' => User::factory()->consultor()->create()->id]);

        expect(fn () => app(CreateCommercialProposalService::class)->handle(proposalData()))
            ->toThrow(InvalidArgumentException::class);
    });

    it('rejects an invalid CPF for a new client', function () {
        $this->post(route('consultor.propostas.cliente.store'), proposalData(['cpf' => '12345678900']))
            ->assertSessionHasErrors('cpf');
    });
});
