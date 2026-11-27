<?php

namespace App\Http\Requests\Usina;

use App\Services\Board\UsinaBoardService;
use App\src\Roles\RoleUser;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateUsinaStageRequest extends FormRequest
{
    // Mudar a etapa da usina é decisão do admin (como era no quadro de onboarding).
    public function authorize(): bool
    {
        return $this->user()?->role_id === RoleUser::$ADMIN;
    }

    public function rules(): array
    {
        return [
            'stage' => ['required', Rule::in(array_column(UsinaBoardService::stages(), 'value'))],
        ];
    }

    public function messages(): array
    {
        return [
            'stage.required' => 'Informe a etapa da usina.',
            'stage.in' => 'Etapa de usina inválida.',
        ];
    }
}
