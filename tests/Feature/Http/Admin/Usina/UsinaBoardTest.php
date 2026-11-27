<?php

use App\Enums\Usina\UsinaOnboardingStage;
use App\Enums\Usina\UsinaOperationalStatus;
use App\Models\Produtor\ProducerProfile;
use App\Models\Users\User;
use App\Models\Usina\Concessionaria;
use App\Models\Usina\UsinaBlock;
use App\Models\Usina\UsinaGenerationRecord;
use App\Models\Usina\UsinaSolar;
use Database\Seeders\DemoUsinaOnboardingSeeder;
use Inertia\Testing\AssertableInertia as Assert;

function boardStageOf(Assert $page, int $id): ?string
{
    return collect($page->toArray()['props']['usinas'])->firstWhere('id', $id)['stage'] ?? null;
}

describe('Quadro único de usinas (implantação + operação + geração)', function () {

    beforeEach(function () {
        $this->admin = User::factory()->admin()->create();
    });

    it('places every usina in one column, from onboarding stage or operational status', function () {
        $onboarding = UsinaSolar::factory()->create(['onboarding_stage' => UsinaOnboardingStage::LeaseAgreement, 'operational_status' => UsinaOperationalStatus::PendingDocumentation]);
        $operating = UsinaSolar::factory()->create(['onboarding_stage' => UsinaOnboardingStage::Completed, 'operational_status' => UsinaOperationalStatus::Active]);
        $legacy = UsinaSolar::factory()->create(['onboarding_stage' => null, 'operational_status' => UsinaOperationalStatus::Maintenance]);
        $pendingDocs = UsinaSolar::factory()->create(['onboarding_stage' => null, 'operational_status' => UsinaOperationalStatus::PendingDocumentation]);

        $this->actingAs($this->admin)
            ->get(route('consultor.producer.usinas.index'))
            ->assertOk()
            ->assertInertia(function (Assert $page) use ($onboarding, $operating, $legacy, $pendingDocs) {
                $page->component('Consultor/Producer/Usina/Board/Page')->has('stages', 10)->has('usinas', 4)->where('canMove', true);
                expect(boardStageOf($page, $onboarding->id))->toBe('lease_agreement')
                    ->and(boardStageOf($page, $operating->id))->toBe('active')
                    ->and(boardStageOf($page, $legacy->id))->toBe('maintenance')
                    ->and(boardStageOf($page, $pendingDocs->id))->toBe('document_analysis');
            });
    });

    it('searches by producer name, company name or plant name', function (string $term, string $expected) {
        UsinaSolar::factory()->create([
            'usina_nome' => 'Usina Solar Bela Vista',
            'producer_profile_id' => ProducerProfile::factory()->create(['tipo_pessoa' => 'pj', 'nome' => null, 'razao_social' => 'Agropecuária Bela Vista LTDA'])->id,
        ]);
        UsinaSolar::factory()->create([
            'usina_nome' => 'Usina Solar Recanto',
            'producer_profile_id' => ProducerProfile::factory()->create(['tipo_pessoa' => 'pf', 'nome' => 'Helena Martins Prado'])->id,
        ]);

        $this->actingAs($this->admin)
            ->get(route('consultor.producer.usinas.index', ['search' => $term]))
            ->assertInertia(fn (Assert $page) => $page->has('usinas', 1)->where('usinas.0.usina_nome', $expected));
    })->with([
        ['Helena', 'Usina Solar Recanto'],
        ['Agropecuária', 'Usina Solar Bela Vista'],
        ['Recanto', 'Usina Solar Recanto'],
    ]);

    it('shows the consultor only the own usinas, without moving them', function () {
        $consultor = User::factory()->consultor()->create();
        $mine = UsinaSolar::factory()->create(['consultor_user_id' => $consultor->id]);
        UsinaSolar::factory()->create();

        $this->actingAs($consultor)
            ->get(route('consultor.producer.usinas.index'))
            ->assertInertia(fn (Assert $page) => $page->has('usinas', 1)->where('usinas.0.id', $mine->id)->where('canMove', false));

        $this->actingAs($consultor)
            ->patch(route('consultor.producer.usinas.stage', $mine), ['stage' => 'maintenance'])
            ->assertForbidden();
    });

    it('moves through onboarding and keeps both fields in sync', function () {
        $usina = UsinaSolar::factory()->create(['onboarding_stage' => UsinaOnboardingStage::DocumentAnalysis, 'onboarding_stage_changed_at' => now()->subDays(10)]);

        $this->actingAs($this->admin)
            ->patch(route('consultor.producer.usinas.stage', $usina), ['stage' => 'ownership_transfer'])
            ->assertRedirect()
            ->assertSessionHas('success');

        $usina->refresh();
        expect($usina->onboarding_stage)->toBe(UsinaOnboardingStage::OwnershipTransfer)
            ->and($usina->operational_status)->toBe(UsinaOperationalStatus::PendingDocumentation)
            ->and($usina->status_changed_at->isToday())->toBeTrue();

        $this->actingAs($this->admin)->patch(route('consultor.producer.usinas.stage', $usina), ['stage' => 'active']);

        $usina->refresh();
        expect($usina->onboarding_stage)->toBe(UsinaOnboardingStage::Completed)
            ->and($usina->operational_status)->toBe(UsinaOperationalStatus::Active);
    });

    it('sends an operating usina back to onboarding', function () {
        $usina = UsinaSolar::factory()->create(['onboarding_stage' => null, 'operational_status' => UsinaOperationalStatus::Active]);

        $this->actingAs($this->admin)->patch(route('consultor.producer.usinas.stage', $usina), ['stage' => 'document_analysis']);

        $usina->refresh();
        expect($usina->onboarding_stage)->toBe(UsinaOnboardingStage::DocumentAnalysis)
            ->and($usina->operational_status)->toBe(UsinaOperationalStatus::PendingDocumentation);
    });

    it('keeps the stage clock when dropped on the same column', function () {
        $changedAt = now()->subDays(10)->startOfSecond();
        $usina = UsinaSolar::factory()->create(['onboarding_stage' => UsinaOnboardingStage::LeaseAgreement]);
        $usina->forceFill(['status_changed_at' => $changedAt])->saveQuietly();

        $this->actingAs($this->admin)->patch(route('consultor.producer.usinas.stage', $usina), ['stage' => 'lease_agreement']);

        expect($usina->refresh()->status_changed_at->equalTo($changedAt))->toBeTrue();
    });

    it('rejects an unknown stage', function () {
        $usina = UsinaSolar::factory()->create(['onboarding_stage' => UsinaOnboardingStage::DocumentAnalysis]);

        $this->actingAs($this->admin)
            ->patch(route('consultor.producer.usinas.stage', $usina), ['stage' => 'completed'])
            ->assertSessionHasErrors('stage');
    });

    it('flags the reference month generation on operating usinas', function () {
        $done = UsinaSolar::factory()->create(['operational_status' => UsinaOperationalStatus::Active]);
        $pending = UsinaSolar::factory()->create(['operational_status' => UsinaOperationalStatus::Active]);
        $onboarding = UsinaSolar::factory()->create(['onboarding_stage' => UsinaOnboardingStage::DocumentAnalysis]);
        $reference = now()->subMonthNoOverflow();
        UsinaGenerationRecord::query()->create([
            'usina_id' => $done->id, 'reference_year' => $reference->year, 'reference_month' => $reference->month,
            'generated_energy_kwh' => 8500, 'available_energy_kwh' => 8000,
        ]);

        $this->actingAs($this->admin)
            ->get(route('consultor.producer.usinas.index'))
            ->assertInertia(function (Assert $page) use ($done, $pending, $onboarding) {
                $usinas = collect($page->toArray()['props']['usinas'])->keyBy('id');
                expect($usinas[$done->id]['generation']['done'])->toBeTrue()
                    ->and($usinas[$pending->id]['generation']['done'])->toBeFalse()
                    ->and($usinas[$onboarding->id]['generation'])->toBeNull();
            });
    });

    it('saves the generation from the board and stays there', function () {
        $usina = UsinaSolar::factory()->create();

        $this->actingAs($this->admin)
            ->from(route('consultor.producer.usinas.index'))
            ->post(route('admin.usinas.generation.store'), [
                'usina_id' => $usina->id, 'reference_year' => 2026, 'reference_month' => 10,
                'generated_energy_kwh' => 7000, 'available_energy_kwh' => 6800,
            ])
            ->assertRedirect(route('consultor.producer.usinas.index'))
            ->assertSessionHas('success');
    });

    it('redirects the old pages to the board', function () {
        $block = UsinaBlock::query()->create(['nome' => 'Grupo Norte', 'status' => 'ativo']);

        $this->actingAs($this->admin)->get('/admin/usinas/onboarding')->assertRedirect('/consultor/producer/usinas');
        $this->actingAs($this->admin)->get('/admin/usinas/geracao')->assertRedirect('/consultor/producer/usinas');
        $this->actingAs($this->admin)->get('/admin/usinas/gestao')->assertRedirect('/consultor/producer/usinas');
        $this->actingAs($this->admin)->get(route('consultor.producer.usina-blocks.show', $block))
            ->assertRedirect(route('consultor.producer.usinas.index', ['usina_block_id' => $block->id]));
    });

    it('lists the groups with their usinas and creates a new one on the same page', function () {
        $block = UsinaBlock::query()->create(['nome' => 'Grupo Norte', 'status' => 'ativo']);
        UsinaSolar::factory()->create(['usina_block_id' => $block->id, 'potencia_usina' => 75]);
        UsinaSolar::factory()->create(['usina_block_id' => null]);

        $this->actingAs($this->admin)
            ->get(route('consultor.producer.usina-blocks.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Consultor/Producer/Usina/Groups/Page')
                ->where('blocks.0.usinas_count', 1)
                ->where('blocks.0.potencia', 75)
                ->where('ungrouped', 1)
                ->where('canManage', true));

        $this->actingAs($this->admin)
            ->from(route('consultor.producer.usina-blocks.index'))
            ->post(route('consultor.producer.usina-blocks.store'), ['nome' => 'Grupo Sul', 'status' => 'ativo'])
            ->assertRedirect(route('consultor.producer.usina-blocks.index'));

        expect(UsinaBlock::query()->where('nome', 'Grupo Sul')->exists())->toBeTrue();
    });

    it('shows the generation history on the usina page', function () {
        $usina = UsinaSolar::factory()->create();
        UsinaGenerationRecord::query()->create([
            'usina_id' => $usina->id, 'reference_year' => 2026, 'reference_month' => 9,
            'generated_energy_kwh' => 8100, 'available_energy_kwh' => 7900,
        ]);

        $this->actingAs($this->admin)
            ->get(route('consultor.producer.usinas.show', $usina))
            ->assertInertia(fn (Assert $page) => $page->has('generation', 1));
    });

    // Sem inversores, módulos e média de geração: campos opcionais no formulário (já deram 500).
    it('starts a newly registered usina in document analysis', function () {
        $this->actingAs($this->admin)
            ->post(route('consultor.producer.usinas.store'), [
                'producer_profile_id' => ProducerProfile::factory()->create()->id,
                'consultor_user_id' => User::factory()->consultor()->create()->id,
                'concessionaria_id' => Concessionaria::factory()->create()->id,
                'usina_nome' => 'Usina Nova do Quadro',
                'potencia_usina' => 500,
                'prazo_locacao' => 10,
                'address' => [],
            ])
            ->assertSessionHasNoErrors()
            ->assertRedirect();

        $usina = UsinaSolar::query()->where('usina_nome', 'Usina Nova do Quadro')->first();

        expect($usina)->not->toBeNull()
            ->and($usina->onboarding_stage)->toBe(UsinaOnboardingStage::DocumentAnalysis);
    });

    it('seeds the demo board once, without duplicating on a second run', function () {
        User::factory()->consultor()->create();
        Concessionaria::factory()->create();
        ProducerProfile::factory()->count(3)->create();

        $this->seed(DemoUsinaOnboardingSeeder::class);
        $this->seed(DemoUsinaOnboardingSeeder::class);

        expect(UsinaSolar::query()->whereNotNull('onboarding_stage')->count())->toBe(6);
    });
});
