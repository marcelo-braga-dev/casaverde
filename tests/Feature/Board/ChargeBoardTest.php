<?php

use App\Models\Cliente\ClientProfile;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Users\User;
use Inertia\Testing\AssertableInertia as Assert;

describe('Quadro de cobranças', function () {

    beforeEach(function () {
        $this->admin = User::factory()->admin()->create();
        $this->consultor = User::factory()->consultor()->create();
    });

    it('shows only the charges of the consultor portfolio', function () {
        $mine = ClientProfile::factory()->create(['consultor_user_id' => $this->consultor->id]);
        CustomerCharge::factory()->open()->create(['client_profile_id' => $mine->id]);
        CustomerCharge::factory()->open()->create();

        $this->actingAs($this->consultor)
            ->get(route('admin.financeiro.cobrancas.quadro'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Admin/Cobranca/Board/Page')
                ->has('stages', 5)
                ->has('charges', 1)
                ->where('consultores', []));
    });

    it('flags open charges without a boleto/Pix', function () {
        CustomerCharge::factory()->open()->create();

        $this->actingAs($this->admin)
            ->get(route('admin.financeiro.cobrancas.quadro'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('charges.0.slip.state', 'missing')
                ->where('charges.0.stalled', true));
    });

    it('hides charges paid long ago unless filtered by period', function () {
        CustomerCharge::factory()->paid()->create(['paid_at' => now()->subDays(60), 'reference_month' => 2, 'reference_year' => 2026]);

        $this->actingAs($this->admin)
            ->get(route('admin.financeiro.cobrancas.quadro'))
            ->assertInertia(fn (Assert $page) => $page->has('charges', 0));

        $this->actingAs($this->admin)
            ->get(route('admin.financeiro.cobrancas.quadro', ['reference_month' => 2, 'reference_year' => 2026]))
            ->assertInertia(fn (Assert $page) => $page->has('charges', 1));
    });
});
