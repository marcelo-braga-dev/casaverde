<?php

namespace App\Services\WhatsApp;

use App\Enums\Cobranca\CustomerChargeStatus;
use App\Models\Cliente\ClientProfile;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Produtor\ProducerProfile;
use App\Models\Proposta\CommercialProposal;
use App\Models\Users\User;
use App\Models\WhatsApp\WhatsAppMessageTemplate;
use App\src\Proposta\ProposalStatus;
use App\src\Roles\RoleUser;
use Illuminate\Support\Collection;

// Central do WhatsApp: monta a fila de mensagens que vale a pena mandar hoje, já com o
// modelo e as variáveis preenchidas. O envio é sempre humano (link wa.me), não há API.
class WhatsAppWorkspaceService
{
    public const DUE_SOON_DAYS = 5;

    public const PAID_RECENT_DAYS = 3;

    public const PROPOSAL_RECENT_DAYS = 15;

    private const CONTACTS_LIMIT = 500;

    public function build(User $user): array
    {
        $consultorId = $user->role_id === RoleUser::$CONSULTOR ? $user->id : null;

        $queue = collect()
            ->merge($this->charges($user, 'overdue'))
            ->merge($this->charges($user, 'due_soon'))
            ->merge($this->charges($user, 'paid'))
            ->merge($this->proposals($consultorId, $user))
            ->values();

        return [
            'queue' => $queue,
            'groups' => [
                ['key' => 'overdue', 'label' => 'Cobranças vencidas', 'color' => '#DC2626', 'count' => $queue->where('group', 'overdue')->count()],
                ['key' => 'due_soon', 'label' => 'Vencendo em até '.self::DUE_SOON_DAYS.' dias', 'color' => '#D97706', 'count' => $queue->where('group', 'due_soon')->count()],
                ['key' => 'paid', 'label' => 'Pagamentos confirmados', 'color' => '#16A34A', 'count' => $queue->where('group', 'paid')->count()],
                ['key' => 'proposal', 'label' => 'Propostas para acompanhar', 'color' => '#2563EB', 'count' => $queue->where('group', 'proposal')->count()],
            ],
            'contacts' => $this->contacts($consultorId),
            'templates' => WhatsAppMessageTemplate::query()
                ->where('is_active', true)
                // Escrito pelo cliente para o consultor: não serve para quem envia daqui.
                ->where('key', '!=', 'falar_consultor')
                ->orderBy('category')
                ->orderBy('name')
                ->get(['key', 'name', 'category', 'message', 'available_variables']),
            'sender' => ['name' => $user->name],
        ];
    }

    private function charges(User $user, string $group): Collection
    {
        $query = CustomerCharge::query()
            ->somenteMinhasCobrancas()
            ->with([
                'clientProfile.consultor:id,name',
                'paymentSlips' => fn ($q) => $q->active()->latest('id'),
            ]);

        match ($group) {
            'overdue' => $query->where('status', CustomerChargeStatus::OVERDUE->value)->orderBy('due_date'),
            'due_soon' => $query->where('status', CustomerChargeStatus::OPEN->value)
                ->whereBetween('due_date', [today()->toDateString(), today()->addDays(self::DUE_SOON_DAYS)->toDateString()])
                ->orderBy('due_date'),
            'paid' => $query->where('status', CustomerChargeStatus::PAID->value)
                ->where('paid_at', '>=', now()->subDays(self::PAID_RECENT_DAYS))
                ->orderByDesc('paid_at'),
        };

        return $query->limit(200)->get()->map(function (CustomerCharge $charge) use ($group, $user) {
            $client = $charge->clientProfile;
            $slip = $charge->paymentSlips->first();
            $value = 'R$ '.number_format((float) $charge->final_amount, 2, ',', '.');
            $due = $charge->due_date?->format('d/m/Y');

            $template = match ($group) {
                'overdue' => 'fatura_vencida',
                'due_soon' => $slip ? 'enviar_boleto' : 'lembrete_vencimento',
                'paid' => 'pagamento_confirmado',
            };

            $detail = match ($group) {
                'overdue' => "Venceu em {$due}",
                'due_soon' => "Vence em {$due}".($slip ? '' : ' · sem boleto/Pix'),
                'paid' => 'Pago em '.$charge->paid_at?->format('d/m/Y'),
            };

            return [
                'key' => "charge-{$charge->id}",
                'group' => $group,
                'contact' => $this->clientContact($client),
                'title' => $client?->display_name ?? 'Cliente #'.$charge->client_profile_id,
                'detail' => $detail.' · '.($charge->reference_label ?? "cobrança #{$charge->id}"),
                'amount' => (float) $charge->final_amount,
                'template_key' => $template,
                'variables' => [
                    'cliente_nome' => $this->firstName($client),
                    'nome' => $this->firstName($client),
                    'mes_referencia' => $charge->reference_label,
                    'valor_fatura' => $value,
                    'data_vencimento' => $due,
                    'dados_pagamento' => $this->paymentData($slip),
                    'consultor_nome' => $client?->consultor?->name ?? $user->name,
                ],
                'href' => route('admin.financeiro.cobrancas.show', $charge->id),
            ];
        });
    }

    private function proposals(?int $consultorId, User $user): Collection
    {
        return CommercialProposal::query()
            ->with('clientProfile.consultor:id,name')
            ->where('status', ProposalStatus::EMITIDA)
            ->where('issued_at', '>=', now()->subDays(self::PROPOSAL_RECENT_DAYS))
            ->whereHas('clientProfile', fn ($q) => $q->where('status', 'proposta_emitida')->somenteDoConsultor($consultorId))
            ->latest('issued_at')
            ->limit(100)
            ->get()
            ->map(fn (CommercialProposal $proposal) => [
                'key' => "proposal-{$proposal->id}",
                'group' => 'proposal',
                'contact' => $this->clientContact($proposal->clientProfile),
                'title' => $proposal->clientProfile?->display_name ?? 'Cliente',
                'detail' => 'Proposta emitida em '.$proposal->issued_at?->format('d/m/Y')
                    .($proposal->discount_percent ? ' · '.rtrim(rtrim(number_format((float) $proposal->discount_percent, 1, ',', ''), '0'), ',').'% de desconto' : ''),
                'amount' => $proposal->valor_medio !== null ? (float) $proposal->valor_medio : null,
                'template_key' => 'proposta_enviada',
                'variables' => [
                    'cliente_nome' => $this->firstName($proposal->clientProfile),
                    'nome' => $this->firstName($proposal->clientProfile),
                    'consultor_nome' => $proposal->clientProfile?->consultor?->name ?? $user->name,
                    'link_proposta' => '',
                ],
                'href' => route('consultor.propostas.cliente.show', $proposal->id),
            ]);
    }

    private function contacts(?int $consultorId): Collection
    {
        $clients = ClientProfile::query()
            ->somenteDoConsultor($consultorId)
            ->with('consultor:id,name')
            ->orderBy('nome')->orderBy('razao_social')
            ->limit(self::CONTACTS_LIMIT)
            ->get()
            ->map(fn (ClientProfile $client) => [
                ...$this->clientContact($client),
                'status' => $client->status,
                'consultor_nome' => $client->consultor?->name,
                'first_name' => $this->firstName($client),
            ]);

        $producers = ProducerProfile::query()
            ->somenteDoConsultor($consultorId)
            ->with('consultor:id,name')
            ->limit(self::CONTACTS_LIMIT)
            ->get()
            ->map(fn (ProducerProfile $producer) => [
                'type' => 'produtor',
                'id' => $producer->id,
                'name' => $producer->display_name,
                'phone' => $producer->contacts?->celular ?: $producer->contacts?->telefone,
                'href' => route('consultor.producer.profiles.show', $producer->id),
                'status' => $producer->status,
                'consultor_nome' => $producer->consultor?->name,
                'first_name' => $this->firstWord($producer->tipo_pessoa === 'pj' ? ($producer->nome_fantasia ?: $producer->display_name) : $producer->display_name),
            ]);

        return $clients->merge($producers)->sortBy(fn ($contact) => mb_strtolower($contact['name']))->values();
    }

    private function clientContact(?ClientProfile $client): array
    {
        return [
            'type' => 'cliente',
            'id' => $client?->id,
            'name' => $client?->display_name ?? 'Cliente',
            'phone' => $client?->contacts?->celular ?: $client?->contacts?->telefone,
            'href' => $client ? route('consultor.user.cliente.show', $client->id) : null,
        ];
    }

    // Mensagem soa mais pessoal com o primeiro nome (PF) ou o nome fantasia (PJ).
    private function firstName(?ClientProfile $client): string
    {
        if (! $client) {
            return '';
        }

        return $client->tipo_pessoa === 'pj'
            ? ($client->nome_fantasia ?: $client->display_name)
            : $this->firstWord($client->display_name);
    }

    private function firstWord(?string $name): string
    {
        return (string) str($name ?? '')->replaceMatches('/\(.*?\)/', '')->trim()->before(' ');
    }

    private function paymentData($slip): string
    {
        if (! $slip) {
            return '';
        }

        $lines = [];

        if ($slip->pix_copy_paste) {
            $lines[] = "Pix copia e cola:\n{$slip->pix_copy_paste}";
        }

        if ($slip->digitable_line) {
            $lines[] = "Linha digitável do boleto:\n{$slip->digitable_line}";
        }

        if ($slip->pdf_url || $slip->checkout_url) {
            $lines[] = 'Link para pagamento: '.($slip->pdf_url ?: $slip->checkout_url);
        }

        return implode("\n\n", $lines);
    }
}
