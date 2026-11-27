<?php

namespace App\Services\Usina;

use App\Enums\Usina\UsinaOnboardingStage;
use App\Enums\Usina\UsinaOperationalStatus;
use App\Models\Usina\UsinaSolar;
use App\Services\Board\UsinaBoardService;

// Move a usina no quadro único, acertando juntos onboarding_stage e operational_status.
class MoveUsinaStageService
{
    public function handle(UsinaSolar $usina, string $stage): UsinaSolar
    {
        // Mover para a mesma coluna não reinicia a contagem de dias.
        if (UsinaBoardService::stageOf($usina) === $stage) {
            return $usina;
        }

        $onboardingStage = UsinaOnboardingStage::tryFrom($stage);

        if ($onboardingStage && $onboardingStage !== UsinaOnboardingStage::Completed) {
            // Em implantação a usina ainda não opera.
            $usina->forceFill([
                'onboarding_stage' => $onboardingStage,
                'onboarding_stage_changed_at' => now(),
                'operational_status' => UsinaOperationalStatus::PendingDocumentation,
            ]);
        } else {
            $status = UsinaOperationalStatus::from($stage);

            // Sair da implantação para qualquer situação operacional encerra o onboarding.
            if ($usina->onboarding_stage && $usina->onboarding_stage !== UsinaOnboardingStage::Completed) {
                $usina->forceFill([
                    'onboarding_stage' => UsinaOnboardingStage::Completed,
                    'onboarding_stage_changed_at' => now(),
                ]);
            }

            $usina->forceFill(['operational_status' => $status]);
        }

        $usina->status_changed_at = now();
        $usina->save();

        return $usina;
    }
}
