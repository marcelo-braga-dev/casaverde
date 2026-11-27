<?php

namespace App\Enums\Cliente;

enum ClientProfileStatus: string
{
    case Prospect = 'prospect';
    case ProposalIssued = 'proposta_emitida';
    case ContractIssued = 'contrato_emitido';
    case ContractSigned = 'contrato_assinado';
    case ActiveClient = 'cliente_ativo';
    case Inactive = 'inativo';
    case Cancelled = 'cancelado';

    public function label(): string
    {
        return match ($this) {
            self::Prospect => 'Prospecção',
            self::ProposalIssued => 'Proposta emitida',
            self::ContractIssued => 'Contrato emitido',
            self::ContractSigned => 'Contrato assinado',
            self::ActiveClient => 'Cliente ativo',
            self::Inactive => 'Inativo',
            self::Cancelled => 'Cancelado',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::Prospect => 'Primeiro contato e qualificação',
            self::ProposalIssued => 'Proposta comercial enviada',
            self::ContractIssued => 'Aguardando assinatura',
            self::ContractSigned => 'Implantação e vínculo com usina',
            self::ActiveClient => 'Acesso ativado na plataforma',
            self::Inactive => 'Sem operação no momento',
            self::Cancelled => 'Relação encerrada',
        };
    }

    public function color(): string
    {
        return match ($this) {
            self::Prospect => '#64748B',
            self::ProposalIssued => '#2563EB',
            self::ContractIssued => '#D97706',
            self::ContractSigned => '#7C3AED',
            self::ActiveClient => '#16A34A',
            self::Inactive => '#94A3B8',
            self::Cancelled => '#DC2626',
        };
    }

    public function isActiveClient(): bool
    {
        return in_array($this, [self::ContractSigned, self::ActiveClient], true);
    }

    // Colunas de saída do funil: cartões antigos somem do quadro para não crescerem para sempre.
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
