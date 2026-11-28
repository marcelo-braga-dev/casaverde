<?php

namespace App\Services\Produtor;

use App\Models\Produtor\ProducerProfile;
use App\src\User\StatusUser;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class DeleteProducerProfileService
{
    // Toda usina precisa de um produtor dono: excluir o produtor deixava as usinas órfãs.
    public function handle(ProducerProfile $producerProfile): void
    {
        $usinas = $producerProfile->usinas()->count();

        if ($usinas > 0) {
            throw new InvalidArgumentException("O produtor tem {$usinas} usina(s) cadastrada(s). Transfira ou exclua as usinas antes de excluir o produtor.");
        }

        DB::transaction(function () use ($producerProfile) {
            $producerProfile->platformUser?->update(['status' => StatusUser::$BLOQUEADO]);

            $producerProfile->delete();
        });
    }
}
