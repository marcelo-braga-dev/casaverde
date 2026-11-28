<?php

namespace App\Http\Requests\Proposta;

use App\Models\Cliente\ClientProfile;
use App\Rules\ValidDocument;
use App\src\Roles\RoleUser;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreCommercialProposalRequest extends FormRequest
{
    public function authorize(): bool
    {
        return auth()->check() && in_array(auth()->user()?->role_id, [RoleUser::$ADMIN, RoleUser::$CONSULTOR], true);
    }

    public function rules(): array
    {
        return [
            'client_profile_id' => ['nullable', 'integer', 'exists:client_profiles,id'],

            'tipo_pessoa' => ['required', Rule::in(['pf', 'pj'])],
            // Cliente novo: documento com dígito errado travava depois a emissão do Pix/boleto.
            'cpf' => ['nullable', 'string', Rule::when(! $this->filled('client_profile_id'), [new ValidDocument])],
            'cnpj' => ['nullable', 'string', Rule::when(! $this->filled('client_profile_id'), [new ValidDocument])],
            'nome' => ['nullable', 'string'],
            'razao_social' => ['nullable', 'string'],
            'nome_fantasia' => ['nullable', 'string'],
            'email' => ['nullable', 'email'],
            'telefone' => ['nullable', 'string'],

            'address' => ['nullable', 'array'],
            'address.cep' => ['nullable', 'string'],
            'address.rua' => ['nullable', 'string'],
            'address.numero' => ['nullable', 'string'],
            'address.complemento' => ['nullable', 'string'],
            'address.bairro' => ['nullable', 'string'],
            'address.cidade' => ['nullable', 'string'],
            'address.estado' => ['nullable', 'string'],
            'address.referencia' => ['nullable', 'string'],
            'address.latitude' => ['nullable', 'numeric'],
            'address.longitude' => ['nullable', 'numeric'],

            'concessionaria_id' => ['required', 'integer', 'exists:concessionarias,id'],
            'media_consumo' => ['nullable'],
            'prazo_locacao' => ['nullable'],
            'valor_medio' => ['nullable'],
            'unidade_consumidora' => ['nullable', 'digits_between:6,12'],
            'valid_until' => ['nullable', 'date'],
            'notes' => ['nullable'],
        ];
    }

    protected function prepareForValidation(): void
    {
        $ucDigits = ltrim(preg_replace('/\D+/', '', (string) $this->input('unidade_consumidora')) ?? '', '0');

        $this->merge([
            'cpf' => ClientProfile::normalizeDocument($this->cpf),
            'cnpj' => ClientProfile::normalizeDocument($this->cnpj),
            'telefone' => ClientProfile::normalizeDocument($this->telefone),
            'email' => $this->email ? mb_strtolower(trim($this->email)) : null,
            'unidade_consumidora' => $ucDigits !== '' ? $ucDigits : null,
        ]);
    }
}
