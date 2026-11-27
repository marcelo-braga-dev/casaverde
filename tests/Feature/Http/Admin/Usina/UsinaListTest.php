<?php

use App\Models\Produtor\ProducerProfile;
use App\Models\Users\User;
use App\Models\Usina\UsinaBlock;
use App\Models\Usina\UsinaGenerationRecord;
use App\Models\Usina\UsinaSolar;
use Inertia\Testing\AssertableInertia as Assert;

describe('Usinas: lista unificada, Geração e Grupos', function () {

    beforeEach(function () {
        $this->admin = User::factory()->admin()->create();

        $this->pj = UsinaSolar::factory()->create([
            'usina_nome' => 'Usina Solar Bela Vista',
            'energia_disponivel_kwh' => 1000,
            'energia_alocada_kwh' => 400,
            'producer_profile_id' => ProducerProfile::factory()->create([
                'tipo_pessoa' => 'pj', 'nome' => null, 'razao_social' => 'Agropecuária Bela Vista LTDA',
            ])->id,
        ]);
        $this->pf = UsinaSolar::factory()->create([
            'usina_nome' => 'Usina Solar Recanto',
            'energia_disponivel_kwh' => 1000,
            'energia_alocada_kwh' => 600,
            'producer_profile_id' => ProducerProfile::factory()->create([
                'tipo_pessoa' => 'pf', 'nome' => 'Helena Martins Prado',
            ])->id,
        ]);
    });

    it('searches by producer name, company name or plant name', function (string $term, string $expected) {
        $this->actingAs($this->admin)
            ->get(route('consultor.producer.usinas.index', ['search' => $term]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('usinas.data', 1)
                ->where('usinas.data.0.usina_nome', $expected));
    })->with([
        ['Helena', 'Usina Solar Recanto'],
        ['Agropecuária', 'Usina Solar Bela Vista'],
        ['Recanto', 'Usina Solar Recanto'],
    ]);

    it('shows the energy summary that used to live in Gestão de Energia', function () {
        $this->actingAs($this->admin)
            ->get(route('consultor.producer.usinas.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('summary.usinas', 2)
                ->where('summary.available_kwh', 2000)
                ->where('summary.allocated_kwh', 1000)
                ->where('summary.occupancy', 50));
    });

    it('limits the consultor to the own usinas, summary included', function () {
        $consultor = User::factory()->consultor()->create();
        $this->pf->update(['consultor_user_id' => $consultor->id]);

        $this->actingAs($consultor)
            ->get(route('consultor.producer.usinas.index'))
            ->assertInertia(fn (Assert $page) => $page->has('usinas.data', 1)->where('summary.usinas', 1));
    });

    it('filters by group and redirects the old pages to the list', function () {
        $block = UsinaBlock::query()->create(['nome' => 'Grupo Norte', 'status' => 'ativo']);
        $this->pj->update(['usina_block_id' => $block->id]);

        $this->actingAs($this->admin)
            ->get(route('consultor.producer.usinas.index', ['usina_block_id' => $block->id]))
            ->assertInertia(fn (Assert $page) => $page->has('usinas.data', 1)->where('usinas.data.0.id', $this->pj->id));

        $this->actingAs($this->admin)->get(route('consultor.producer.usina-blocks.show', $block))
            ->assertRedirect(route('consultor.producer.usinas.index', ['usina_block_id' => $block->id]));
        $this->actingAs($this->admin)->get('/admin/usinas/gestao')->assertRedirect('/consultor/producer/usinas');
    });

    it('creates a group from the list dialog and stays on the list', function () {
        $this->actingAs($this->admin)
            ->from(route('consultor.producer.usinas.index'))
            ->post(route('consultor.producer.usina-blocks.store'), ['nome' => 'Grupo Sul', 'status' => 'ativo'])
            ->assertRedirect(route('consultor.producer.usinas.index'));

        expect(UsinaBlock::query()->where('nome', 'Grupo Sul')->exists())->toBeTrue();
    });

    it('lists every usina for the chosen month in the Geração view and saves inline', function () {
        UsinaGenerationRecord::query()->create([
            'usina_id' => $this->pj->id, 'reference_year' => 2026, 'reference_month' => 10,
            'generated_energy_kwh' => 8500, 'available_energy_kwh' => 8000,
        ]);

        $this->actingAs($this->admin)
            ->get(route('admin.usinas.generation.index', ['month' => 10, 'year' => 2026]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Usina/Generation/Index/Page')
                ->has('usinas', 2)
                ->where('usinas', fn ($usinas) => collect($usinas)->firstWhere('id', $this->pj->id)['record']['generated_energy_kwh'] == 8500));

        $this->actingAs($this->admin)
            ->from(route('admin.usinas.generation.index'))
            ->post(route('admin.usinas.generation.store'), [
                'usina_id' => $this->pf->id, 'reference_year' => 2026, 'reference_month' => 10,
                'generated_energy_kwh' => 7000, 'available_energy_kwh' => 6800,
            ])
            ->assertRedirect(route('admin.usinas.generation.index'))
            ->assertSessionHas('success');
    });

    it('shows the generation history on the usina page', function () {
        UsinaGenerationRecord::query()->create([
            'usina_id' => $this->pj->id, 'reference_year' => 2026, 'reference_month' => 9,
            'generated_energy_kwh' => 8100, 'available_energy_kwh' => 7900,
        ]);

        $this->actingAs($this->admin)
            ->get(route('consultor.producer.usinas.show', $this->pj))
            ->assertInertia(fn (Assert $page) => $page->has('generation', 1)->where('onboardingStage', null));
    });
});
