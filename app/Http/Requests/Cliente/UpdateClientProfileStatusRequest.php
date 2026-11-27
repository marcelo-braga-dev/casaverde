<?php

namespace App\Http\Requests\Cliente;

use App\Enums\Cliente\ClientProfileStatus;
use App\Models\Cliente\ClientProfile;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateClientProfileStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        $clientProfile = $this->route('clientProfile');

        return $clientProfile instanceof ClientProfile
            && (bool) $this->user()?->can('update', $clientProfile);
    }

    public function rules(): array
    {
        return [
            'status' => ['required', Rule::enum(ClientProfileStatus::class)],
        ];
    }

    public function messages(): array
    {
        return [
            'status.required' => 'Informe o status do cliente.',
            'status.enum' => 'Status de cliente inválido.',
        ];
    }
}
