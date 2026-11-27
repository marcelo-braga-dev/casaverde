<?php

namespace App\Enums\Usina;

enum UsinaOnboardingStage: string
{
    case DocumentAnalysis = 'document_analysis';
    case ContractSignature = 'contract_signature';
    case RegistrationForm = 'registration_form';
    case MembershipAgreement = 'membership_agreement';
    case LeaseAgreement = 'lease_agreement';
    case OwnershipTransfer = 'ownership_transfer';
    case Completed = 'completed';

    public function label(): string
    {
        return match ($this) {
            self::DocumentAnalysis => 'Análise de documentos',
            self::ContractSignature => 'Assinatura de contrato',
            self::RegistrationForm => 'Ficha de inscrição',
            self::MembershipAgreement => 'Contrato de adesão',
            self::LeaseAgreement => 'Contrato de aluguel',
            self::OwnershipTransfer => 'Troca de titularidade',
            self::Completed => 'Concluído',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::DocumentAnalysis => 'Conferência dos documentos da usina',
            self::ContractSignature => 'Contrato com o produtor para assinar',
            self::RegistrationForm => 'Cadastro na concessionária',
            self::MembershipAgreement => 'Adesão ao consórcio/cooperativa',
            self::LeaseAgreement => 'Arrendamento da usina',
            self::OwnershipTransfer => 'Titularidade junto à concessionária',
            self::Completed => 'Pronta para receber clientes',
        };
    }

    public function color(): string
    {
        return match ($this) {
            self::DocumentAnalysis => '#64748B',
            self::ContractSignature => '#2563EB',
            self::RegistrationForm => '#7C3AED',
            self::MembershipAgreement => '#0891B2',
            self::LeaseAgreement => '#DB2777',
            self::OwnershipTransfer => '#D97706',
            self::Completed => '#16A34A',
        };
    }

    public static function options(): array
    {
        return array_map(
            fn (self $stage) => [
                'value' => $stage->value,
                'label' => $stage->label(),
                'description' => $stage->description(),
                'color' => $stage->color(),
                'closed' => false,
            ],
            self::cases()
        );
    }
}
