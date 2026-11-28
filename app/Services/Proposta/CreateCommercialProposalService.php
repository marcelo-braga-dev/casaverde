<?php

namespace App\Services\Proposta;

use App\Enums\Cliente\ClientProfileStatus;
use App\Models\Cliente\ClientProfile;
use App\Models\Endereco\Address;
use App\Models\Proposta\CommercialProposal;
use App\Models\Users\UserContact;
use App\Services\Cliente\CreateOrFindClientProfileService;
use App\Services\Cliente\StoreDiscountRuleService;
use App\Services\Config\SystemSettingService;
use App\src\Proposta\ProposalStatus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use InvalidArgumentException;

class CreateCommercialProposalService
{
    public function __construct(
        private readonly CreateOrFindClientProfileService $createOrFindClient,
        private readonly StoreDiscountRuleService $discountRules,
        private readonly SystemSettingService $settings,
    ) {}

    public function handle(array $data): array
    {
        return DB::transaction(function () use ($data) {
            $defaultDiscount = (float) $this->settings->get('default_discount_percentage', 20);

            [$client, $clientAlreadyExists] = $this->resolveClient($data, $defaultDiscount);

            // =============================
            // ENDEREÇO
            // =============================

            $address = $this->createAddressIfFilled(
                $data['address'] ?? []
            );

            // =============================
            // DESCONTO ATIVO
            // =============================

            $activeDiscount = $client->activeDiscountRule;

            $discountPercent = $activeDiscount
                ? (float) $activeDiscount->discount_percent
                : $defaultDiscount;

            // =============================
            // PROPOSTA
            // =============================

            $proposal = CommercialProposal::create([
                'client_profile_id' => $client->id,
                'consultor_user_id' => $client->consultor_user_id ?? auth()->user()->id,
                'concessionaria_id' => $data['concessionaria_id'],
                'address_id' => $address?->id,
                'status' => ProposalStatus::EMITIDA,
                'issued_at' => now(),
                'valid_until' => $data['valid_until'] ?? null,
                'media_consumo' => $data['media_consumo'] ?? null,
                'discount_percent' => $discountPercent,
                'prazo_locacao' => $data['prazo_locacao'] ?? null,
                'valor_medio' => $data['valor_medio'] ?? null,
                'unidade_consumidora' => $data['unidade_consumidora'] ?? null,
                'notes' => $data['notes'] ?? null,
            ]);

            // Nova proposta para quem já avançou no funil (contrato, cliente ativo) não o faz regredir.
            if (in_array($client->status, [null, ClientProfileStatus::Prospect->value], true)) {
                $client->update(['status' => ClientProfileStatus::ProposalIssued->value]);
            }

            return [
                'proposal' => $proposal,
                'client_already_exists' => $clientAlreadyExists,
                'client_message' => $clientAlreadyExists
                    ? 'Cliente existente utilizado.'
                    : 'Cliente criado com sucesso.',
            ];
        });
    }

    /**
     * Cliente escolhido na lista, já cadastrado com o mesmo CPF/CNPJ ou novo. Antes o novo
     * nascia sem consultor (sumia da carteira de quem emitiu), sem contato e duplicado
     * quando o documento já existia; e o client_profile_id não era checado contra a carteira.
     *
     * @return array{0: ClientProfile, 1: bool}
     */
    private function resolveClient(array $data, float $defaultDiscount): array
    {
        if (! empty($data['client_profile_id'])) {
            $client = ClientProfile::query()->with('activeDiscountRule')->findOrFail($data['client_profile_id']);
            $this->ensureInPortfolio($client);

            return [$client, true];
        }

        if (! empty($data['cpf']) || ! empty($data['cnpj'])) {
            $result = $this->createOrFindClient->handle([
                ...$data,
                'tipo_pessoa' => $data['tipo_pessoa'] ?? (! empty($data['cnpj']) && empty($data['cpf']) ? 'pj' : 'pf'),
                'celular' => $data['telefone'] ?? null,
                'telefone' => null,
            ]);

            $client = $result['client_profile']->load('activeDiscountRule');
            $this->ensureInPortfolio($client);

            return [$client, ! $result['created']];
        }

        $client = ClientProfile::create([
            'tipo_pessoa' => $data['tipo_pessoa'],
            'nome' => $data['nome'] ?? null,
            'razao_social' => $data['razao_social'] ?? null,
            'nome_fantasia' => $data['nome_fantasia'] ?? null,
            'contacts_id' => UserContact::create([
                'celular' => $data['telefone'] ?? null,
                'email' => $data['email'] ?? null,
            ])->id,
            'consultor_user_id' => auth()->id(),
            'status' => ClientProfileStatus::Prospect->value,
            'is_active_client' => false,
        ]);

        $this->discountRules->handle(
            clientProfile: $client,
            discountPercent: $defaultDiscount,
            startsOn: now()->toDateTimeString(),
        );

        return [$client->load('activeDiscountRule'), false];
    }

    private function ensureInPortfolio(ClientProfile $client): void
    {
        if (Gate::denies('update', $client)) {
            throw new InvalidArgumentException('Este cliente pertence à carteira de outro consultor.');
        }
    }

    private function createAddressIfFilled(array $data): ?Address
    {
        $filtered = collect($data)
            ->map(fn ($value) => $value === '' ? null : $value)
            ->filter(fn ($value) => ! is_null($value))
            ->toArray();

        if (empty($filtered)) {
            return null;
        }

        return Address::create($filtered);
    }
}
