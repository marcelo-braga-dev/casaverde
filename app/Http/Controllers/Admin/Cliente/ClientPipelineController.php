<?php

namespace App\Http\Controllers\Admin\Cliente;

use App\Enums\Cliente\ClientProfileStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Cliente\UpdateClientProfileStatusRequest;
use App\Models\Cliente\ClientProfile;
use App\Models\Users\User;
use App\Repositories\Cliente\ClientProfileRepository;
use App\Services\Cliente\MoveClientProfileStatusService;
use App\src\Roles\RoleUser;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ClientPipelineController extends Controller
{
    // Cartão parado no mesmo status por mais que isso aparece em destaque.
    private const STALLED_AFTER_DAYS = 15;

    private const CLOSED_VISIBLE_DAYS = 60;

    // Etapas finais do funil não contam como "paradas".
    private const NEVER_STALLED = [
        ClientProfileStatus::ActiveClient,
        ClientProfileStatus::Inactive,
        ClientProfileStatus::Cancelled,
    ];

    public function index(Request $request, ClientProfileRepository $repository): Response
    {
        $this->authorize('viewAny', ClientProfile::class);

        $filters = $request->only(['search', 'tipo_pessoa', 'consultor_id']);
        $isAdmin = $request->user()->role_id === RoleUser::$ADMIN;

        $clients = $repository->pipeline($filters, self::CLOSED_VISIBLE_DAYS)
            ->map(fn (ClientProfile $client) => $this->card($client))
            ->values();

        return Inertia::render('Consultor/Cliente/Pipeline/Page', [
            'stages' => ClientProfileStatus::options(),
            'clients' => $clients,
            'filters' => $filters,
            'consultores' => $isAdmin
                ? User::query()->where('role_id', RoleUser::$CONSULTOR)->orderBy('name')->get(['id', 'name'])
                : [],
            'stalledAfterDays' => self::STALLED_AFTER_DAYS,
            'closedVisibleDays' => self::CLOSED_VISIBLE_DAYS,
        ]);
    }

    public function update(
        UpdateClientProfileStatusRequest $request,
        ClientProfile $clientProfile,
        MoveClientProfileStatusService $service,
    ): RedirectResponse {
        $status = ClientProfileStatus::from($request->validated('status'));

        $service->handle($clientProfile, $status);

        return redirect()
            ->back()
            ->with('success', "{$clientProfile->display_name}: {$status->label()}.");
    }

    private function isStalled(ClientProfile $client, ClientProfileStatus $status, ?int $days): bool
    {
        if ($days === null || $days <= self::STALLED_AFTER_DAYS || in_array($status, self::NEVER_STALLED, true)) {
            return false;
        }

        // Contrato assinado já vinculado a usina está operando: a implantação terminou.
        return ! ($status === ClientProfileStatus::ContractSigned && $client->active_usina_links_count > 0);
    }

    private function card(ClientProfile $client): array
    {
        $status = ClientProfileStatus::from($client->status);
        $proposal = $client->proposals->first();
        $days = $client->status_changed_at ? (int) $client->status_changed_at->diffInDays(now()) : null;

        return [
            'id' => $client->id,
            'client_code' => $client->client_code,
            'name' => $client->display_name,
            'tipo_pessoa' => $client->tipo_pessoa,
            'documento' => $client->documento,
            'email' => $client->contacts?->email,
            'phone' => $client->contacts?->celular ?: $client->contacts?->telefone,
            'consultor' => $client->consultor?->name,
            'status' => $status->value,
            'days_in_stage' => $days,
            'stalled' => $this->isStalled($client, $status, $days),
            'consumer_units_count' => (int) $client->consumer_units_count,
            'active_usina_links_count' => (int) $client->active_usina_links_count,
            'has_platform_access' => (bool) $client->platform_user_id,
            'media_consumo' => $proposal?->media_consumo,
            'valor_medio' => $proposal?->valor_medio,
            'discount_percent' => $proposal?->discount_percent !== null ? (float) $proposal->discount_percent : null,
        ];
    }
}
