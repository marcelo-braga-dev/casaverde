<?php

namespace App\Services\Cliente;

use App\Enums\Cobranca\CustomerChargeStatus;
use App\Models\Cliente\ClientProfile;
use App\Models\Cliente\ClientUsinaLink;
use App\Models\Cobranca\CustomerCharge;
use App\src\User\StatusUser;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class DeleteClientProfileService
{
    public function __construct(
        private readonly AttachClientToUsinaService $usinaLinks,
    ) {}

    // Excluir com cobrança em andamento deixava cobrança e boleto/Pix vivos sem dono: o
    // consultor deixava de vê-los e o cliente ainda podia pagar.
    public function handle(ClientProfile $clientProfile): void
    {
        $pending = CustomerCharge::query()
            ->where('client_profile_id', $clientProfile->id)
            ->whereNotIn('status', CustomerChargeStatus::finalValues())
            ->count();

        if ($pending > 0) {
            throw new InvalidArgumentException("O cliente tem {$pending} cobrança(s) em andamento. Receba ou cancele as cobranças antes de excluir.");
        }

        DB::transaction(function () use ($clientProfile) {
            ClientUsinaLink::query()
                ->where('client_profile_id', $clientProfile->id)
                ->where('is_active', true)
                ->get()
                ->each(fn (ClientUsinaLink $link) => $this->usinaLinks->endLink($link));

            // Sem perfil, o acesso ao portal fica sem nada para mostrar.
            $clientProfile->platformUser?->update(['status' => StatusUser::$BLOQUEADO]);

            $clientProfile->delete();
        });
    }
}
