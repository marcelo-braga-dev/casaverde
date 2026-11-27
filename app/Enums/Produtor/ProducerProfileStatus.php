<?php

namespace App\Enums\Produtor;

enum ProducerProfileStatus: string
{
    case Lead = 'lead';
    case Prospect = 'prospect';
    case ProposalIssued = 'proposta_emitida';
    case Integrating = 'em_integracao';
    case Active = 'ativo';
    case Inactive = 'inativo';
    case Cancelled = 'cancelado';

    public function label(): string
    {
        return match ($this) {
            self::Lead => 'Lead',
            self::Prospect => 'Prospecção',
            self::ProposalIssued => 'Proposta emitida',
            self::Integrating => 'Em integração',
            self::Active => 'Ativo',
            self::Inactive => 'Inativo',
            self::Cancelled => 'Cancelado',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::Lead => 'Contato inicial, ainda não qualificado',
            self::Prospect => 'Usina e documentos em análise',
            self::ProposalIssued => 'Proposta de arrendamento enviada',
            self::Integrating => 'Contrato e usina em implantação',
            self::Active => 'Usina gerando para a carteira',
            self::Inactive => 'Sem operação no momento',
            self::Cancelled => 'Negociação ou parceria encerrada',
        };
    }

    public function color(): string
    {
        return match ($this) {
            self::Lead => '#64748B',
            self::Prospect => '#0891B2',
            self::ProposalIssued => '#2563EB',
            self::Integrating => '#D97706',
            self::Active => '#16A34A',
            self::Inactive => '#94A3B8',
            self::Cancelled => '#DC2626',
        };
    }

    public function isActiveProducer(): bool
    {
        return $this === self::Active;
    }

    public function isClosed(): bool
    {
        return in_array($this, [self::Inactive, self::Cancelled], true);
    }

    public static function closedValues(): array
    {
        return array_values(array_map(fn (self $status) => $status->value, array_filter(self::cases(), fn (self $status) => $status->isClosed())));
    }

    public static function options(): array
    {
        return array_map(fn (self $status) => [
            'value' => $status->value,
            'label' => $status->label(),
            'description' => $status->description(),
            'color' => $status->color(),
            'closed' => $status->isClosed(),
        ], self::cases());
    }
}
