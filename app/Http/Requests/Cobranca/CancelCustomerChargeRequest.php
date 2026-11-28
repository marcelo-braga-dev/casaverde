<?php

namespace App\Http\Requests\Cobranca;

use App\Enums\Cobranca\ChargeCancelMode;
use App\src\Roles\RoleUser;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CancelCustomerChargeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return auth()->check() && in_array(auth()->user()?->role_id, [RoleUser::$ADMIN, RoleUser::$CONSULTOR], true);
    }

    public function rules(): array
    {
        return [
            'reason' => ['nullable', 'string', 'max:1000'],
            'mode' => ['nullable', Rule::enum(ChargeCancelMode::class)],
            'stay' => ['nullable', 'boolean'],
        ];
    }
}
