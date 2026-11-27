<?php

namespace App\Services\Cliente;

use App\Enums\Cliente\ClientProfileStatus;
use App\Models\Cliente\ClientProfile;

class MoveClientProfileStatusService
{
    public function handle(ClientProfile $clientProfile, ClientProfileStatus $status): ClientProfile
    {
        // Mover para o mesmo status não reinicia a contagem de dias na etapa.
        if ($clientProfile->status === $status->value) {
            return $clientProfile;
        }

        $attributes = [
            'status' => $status->value,
            'is_active_client' => $status->isActiveClient(),
        ];

        if ($status->isActiveClient() && ! $clientProfile->activated_at) {
            $attributes['activated_at'] = now();
        }

        $clientProfile->update($attributes);

        return $clientProfile;
    }
}
