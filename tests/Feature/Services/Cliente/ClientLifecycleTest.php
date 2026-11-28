<?php

use App\Models\Cliente\ClientAccessInvite;
use App\Models\Cliente\ClientProfile;
use App\Models\Proposta\CommercialProposal;
use App\Models\Users\User;
use App\Services\Cliente\ActivateClientAccountService;
use App\Services\Cliente\IssueClientContractService;
use Illuminate\Support\Facades\Hash;

describe('Ciclo do cliente: contrato e ativação do acesso', function () {

    beforeEach(function () {
        $this->actingAs(User::factory()->admin()->create());
    });

    it('creates the platform user with the active status code when issuing a contract', function () {
        $proposal = CommercialProposal::factory()->create();

        $result = app(IssueClientContractService::class)->handle($proposal, ['status' => 'issued', 'tipo_pessoa' => 'pf']);

        expect($result['user']->status)->toBe('1')
            ->and($result['user']->isBlocked())->toBeFalse()
            ->and($proposal->clientProfile->refresh()->status)->toBe('contrato_emitido');
    });

    it('never moves an active client back when the contract is edited', function () {
        $client = ClientProfile::factory()->active()->create(['status' => 'cliente_ativo']);
        $proposal = CommercialProposal::factory()->create(['client_profile_id' => $client->id]);

        app(IssueClientContractService::class)->handle($proposal, ['status' => 'issued', 'tipo_pessoa' => 'pf']);

        expect($client->refresh()->status)->toBe('cliente_ativo');
    });

    it('marks the client as active client when the contract is signed', function () {
        $client = ClientProfile::factory()->prospect()->create();
        $proposal = CommercialProposal::factory()->create(['client_profile_id' => $client->id]);

        app(IssueClientContractService::class)->handle($proposal, ['status' => 'signed', 'tipo_pessoa' => 'pf']);

        expect($client->refresh()->status)->toBe('contrato_assinado')
            ->and($client->is_active_client)->toBeTrue();
    });

    it('lets the invited client take over the user created by the contract', function () {
        $proposal = CommercialProposal::factory()->create();
        $contractUser = app(IssueClientContractService::class)
            ->handle($proposal, ['status' => 'signed', 'tipo_pessoa' => 'pf'])['user'];

        $invite = ClientAccessInvite::create([
            'client_profile_id' => $proposal->client_profile_id,
            'email' => 'cliente@example.com',
            'created_by_user_id' => auth()->id(),
            'expires_at' => now()->addDay(),
        ]);

        $result = app(ActivateClientAccountService::class)->handle($invite->token, 'Maria Cliente', 'SenhaForte#2026');

        expect($result['user']->id)->toBe($contractUser->id)
            ->and($result['user']->email)->toBe('cliente@example.com')
            ->and(Hash::check('SenhaForte#2026', $result['user']->password))->toBeTrue()
            ->and($result['client_profile']->status)->toBe('cliente_ativo')
            ->and($invite->refresh()->used_at)->not->toBeNull()
            ->and(User::where('role_id', 4)->count())->toBe(1);
    });

    it('refuses the invite when the email belongs to another user', function () {
        $client = ClientProfile::factory()->active()->create();
        User::factory()->create(['email' => 'ocupado@example.com']);

        $invite = ClientAccessInvite::create([
            'client_profile_id' => $client->id,
            'email' => 'ocupado@example.com',
            'created_by_user_id' => auth()->id(),
            'expires_at' => now()->addDay(),
        ]);

        expect(fn () => app(ActivateClientAccountService::class)->handle($invite->token, 'Fulano', 'SenhaForte#2026'))
            ->toThrow(InvalidArgumentException::class, 'Já existe um usuário');
    });
});
