<?php

namespace App\Http\Controllers\Admin\Produtor;

use App\Enums\Produtor\ProducerProfileStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Produtor\UpdateProducerProfileStatusRequest;
use App\Models\Produtor\ProducerProfile;
use App\Models\Users\User;
use App\Repositories\Produtor\ProducerProfileRepository;
use App\Services\Produtor\MoveProducerProfileStatusService;
use App\src\Roles\RoleUser;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProducerPipelineController extends Controller
{
    private const STALLED_AFTER_DAYS = 15;

    private const CLOSED_VISIBLE_DAYS = 60;

    private const NEVER_STALLED = [
        ProducerProfileStatus::Active,
        ProducerProfileStatus::Inactive,
        ProducerProfileStatus::Cancelled,
    ];

    public function index(Request $request, ProducerProfileRepository $repository): Response
    {
        $this->authorize('viewAny', ProducerProfile::class);

        $filters = $request->only(['search', 'tipo_pessoa', 'consultor_id']);

        $producers = $repository->pipeline($filters, self::CLOSED_VISIBLE_DAYS)
            ->map(fn (ProducerProfile $producer) => $this->card($producer))
            ->values();

        return Inertia::render('Consultor/Producer/Pipeline/Page', [
            'stages' => ProducerProfileStatus::options(),
            'producers' => $producers,
            'filters' => $filters,
            'consultores' => $request->user()->role_id === RoleUser::$ADMIN
                ? User::query()->where('role_id', RoleUser::$CONSULTOR)->orderBy('name')->get(['id', 'name'])
                : [],
            'stalledAfterDays' => self::STALLED_AFTER_DAYS,
            'closedVisibleDays' => self::CLOSED_VISIBLE_DAYS,
        ]);
    }

    public function update(
        UpdateProducerProfileStatusRequest $request,
        ProducerProfile $producerProfile,
        MoveProducerProfileStatusService $service,
    ): RedirectResponse {
        $status = ProducerProfileStatus::from($request->validated('status'));

        $service->handle($producerProfile, $status);

        return redirect()
            ->back()
            ->with('success', "{$producerProfile->display_name}: {$status->label()}.");
    }

    private function card(ProducerProfile $producer): array
    {
        $status = ProducerProfileStatus::from($producer->status);
        $proposal = $producer->proposals->first();
        $days = $producer->status_changed_at ? (int) $producer->status_changed_at->diffInDays(now()) : null;
        $hasUsinas = $producer->usinas_count > 0;

        return [
            'id' => $producer->id,
            'code' => $producer->producer_code,
            'name' => $producer->display_name,
            'tipo_pessoa' => $producer->tipo_pessoa,
            'documento' => $producer->cpf ?: $producer->cnpj,
            'email' => $producer->contacts?->email,
            'phone' => $producer->contacts?->celular ?: $producer->contacts?->telefone,
            'consultor' => $producer->consultor?->name,
            'status' => $status->value,
            'days_in_stage' => $days,
            'stalled' => $days !== null && $days > self::STALLED_AFTER_DAYS && ! in_array($status, self::NEVER_STALLED, true),
            'usinas_count' => (int) $producer->usinas_count,
            // Sem usina cadastrada, a potência/geração vêm da última proposta.
            'potencia_kwp' => $hasUsinas ? (float) $producer->usinas_potencia : ($proposal?->potencia_usina !== null ? (float) $proposal->potencia_usina : null),
            'geracao_kwh' => $hasUsinas ? (float) $producer->usinas_geracao : ($proposal?->media_geracao !== null ? (float) $proposal->media_geracao : null),
            'valor_investimento' => $proposal?->valor_investimento !== null ? (float) $proposal->valor_investimento : null,
        ];
    }
}
