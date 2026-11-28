<?php

namespace App\Services\Cliente;

use App\Enums\Cliente\ClientProfileStatus;
use App\Models\Cliente\ClientAccessInvite;
use App\Models\Users\User;
use App\src\Roles\RoleUser;
use App\src\User\StatusUser;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use InvalidArgumentException;

class ActivateClientAccountService
{
    public function handle(string $token, string $name, string $password): array
    {
        return DB::transaction(function () use ($token, $name, $password) {
            // Travado: dois envios do formulário criavam dois usuários para o mesmo convite.
            $invite = ClientAccessInvite::query()
                ->with('clientProfile.platformUser')
                ->where('token', $token)
                ->lockForUpdate()
                ->first();

            if (! $invite) {
                throw new InvalidArgumentException('Convite inválido.');
            }

            if (! $invite->canBeUsed()) {
                throw new InvalidArgumentException('Este convite expirou ou já foi utilizado.');
            }

            $clientProfile = $invite->clientProfile;

            if (! $clientProfile) {
                throw new InvalidArgumentException('Convite inválido.');
            }

            // A emissão do contrato já cria o usuário do cliente (senha provisória, às vezes
            // com e-mail sintético). O convite é a forma de o cliente assumir esse acesso:
            // antes ele era recusado com "já possui acesso" e nunca conseguia entrar.
            $user = $clientProfile->platformUser;

            $emailTaken = User::query()
                ->where('email', $invite->email)
                ->when($user, fn ($q) => $q->whereKeyNot($user->id))
                ->exists();

            if ($emailTaken) {
                throw new InvalidArgumentException('Já existe um usuário cadastrado com este email.');
            }

            $attributes = [
                'name' => $name,
                'email' => $invite->email,
                'password' => Hash::make($password),
                'status' => StatusUser::$ATIVO,
            ];

            if ($user) {
                $user->update($attributes);
            } else {
                $user = User::create($attributes + [
                    'role_id' => RoleUser::$CLIENTE,
                    'consultor_id' => $clientProfile->consultor_user_id,
                ]);
            }

            $clientProfile->update([
                'platform_user_id' => $user->id,
                'status' => ClientProfileStatus::ActiveClient->value,
                'is_active_client' => true,
                'activated_at' => $clientProfile->activated_at ?? now(),
            ]);

            $invite->update(['used_at' => now()]);

            return [
                'user' => $user,
                'client_profile' => $clientProfile->fresh(),
                'invite' => $invite->fresh(),
            ];
        });
    }
}
