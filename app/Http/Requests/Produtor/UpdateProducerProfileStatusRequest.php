<?php

namespace App\Http\Requests\Produtor;

use App\Enums\Produtor\ProducerProfileStatus;
use App\Models\Produtor\ProducerProfile;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProducerProfileStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        $producerProfile = $this->route('producerProfile');

        return $producerProfile instanceof ProducerProfile
            && (bool) $this->user()?->can('update', $producerProfile);
    }

    public function rules(): array
    {
        return [
            'status' => ['required', Rule::enum(ProducerProfileStatus::class)],
        ];
    }

    public function messages(): array
    {
        return [
            'status.required' => 'Informe o status do produtor.',
            'status.enum' => 'Status de produtor inválido.',
        ];
    }
}
