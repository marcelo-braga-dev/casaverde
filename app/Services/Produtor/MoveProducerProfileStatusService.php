<?php

namespace App\Services\Produtor;

use App\Enums\Produtor\ProducerProfileStatus;
use App\Models\Produtor\ProducerProfile;

class MoveProducerProfileStatusService
{
    public function handle(ProducerProfile $producerProfile, ProducerProfileStatus $status): ProducerProfile
    {
        // Mover para o mesmo status não reinicia a contagem de dias na etapa.
        if ($producerProfile->status === $status->value) {
            return $producerProfile;
        }

        $attributes = [
            'status' => $status->value,
            'is_active_producer' => $status->isActiveProducer(),
        ];

        if ($status->isActiveProducer() && ! $producerProfile->activated_at) {
            $attributes['activated_at'] = now();
        }

        $producerProfile->update($attributes);

        return $producerProfile;
    }
}
