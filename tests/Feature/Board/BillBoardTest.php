<?php

use App\Models\Cobranca\CustomerCharge;
use App\Models\Fatura\ConcessionaireBill;
use App\Models\Users\User;
use App\Models\Usina\Concessionaria;
use Inertia\Testing\AssertableInertia as Assert;

function readyBill(array $attributes = []): ConcessionaireBill
{
    return ConcessionaireBill::factory()->create(array_merge([
        'nome' => 'Titular da Fatura',
        'concessionaria_id' => Concessionaria::factory()->create()->id,
        'pdf_original_name' => 'fatura.pdf',
        'injected_consumption_amount' => 180.00,
    ], $attributes));
}

describe('Quadro de faturas', function () {

    beforeEach(function () {
        $this->admin = User::factory()->admin()->create();
    });

    it('places each bill in its billing stage', function () {
        $blocked = ConcessionaireBill::factory()->create();
        $ready = readyBill();
        $noCharge = readyBill(['review_status' => 'approved', 'reviewed_at' => now()]);
        $charged = readyBill(['review_status' => 'approved', 'reviewed_at' => now()]);
        CustomerCharge::factory()->open()->create(['concessionaire_bill_id' => $charged->id, 'client_profile_id' => $charged->client_profile_id]);

        $this->actingAs($this->admin)
            ->get(route('admin.relatorios.faturas.quadro'))
            ->assertOk()
            ->assertInertia(function (Assert $page) use ($blocked, $ready, $noCharge, $charged) {
                $page->component('Admin/Fatura/Board/Page')->has('stages', 5)->has('bills', 4);
                $stages = collect($page->toArray()['props']['bills'])->pluck('stage', 'id');
                expect($stages[$blocked->id])->toBe('blocked')
                    ->and($stages[$ready->id])->toBe('ready')
                    ->and($stages[$noCharge->id])->toBe('no_charge')
                    ->and($stages[$charged->id])->toBe('charged');
            });
    });

    it('puts a bill marked as not to be charged in its own column and hides it once old', function () {
        $recent = readyBill(['review_status' => 'approved', 'reviewed_at' => now(), 'charge_waived_at' => now()]);
        readyBill(['review_status' => 'approved', 'reviewed_at' => now()->subDays(60), 'charge_waived_at' => now()->subDays(60)]);

        $this->actingAs($this->admin)
            ->get(route('admin.relatorios.faturas.quadro'))
            ->assertInertia(function (Assert $page) use ($recent) {
                $page->has('bills', 1);
                expect($page->toArray()['props']['bills'][0])->toMatchArray(['id' => $recent->id, 'stage' => 'waived']);
            });
    });

    it('hides old approved bills that already have a charge unless filtered by period', function () {
        $old = readyBill(['review_status' => 'approved', 'reviewed_at' => now()->subDays(60), 'reference_month' => 1, 'reference_year' => 2026]);
        CustomerCharge::factory()->paid()->create(['concessionaire_bill_id' => $old->id, 'client_profile_id' => $old->client_profile_id]);

        $this->actingAs($this->admin)
            ->get(route('admin.relatorios.faturas.quadro'))
            ->assertInertia(fn (Assert $page) => $page->has('bills', 0));

        $this->actingAs($this->admin)
            ->get(route('admin.relatorios.faturas.quadro', ['reference_month' => 1, 'reference_year' => 2026]))
            ->assertInertia(fn (Assert $page) => $page->has('bills', 1));
    });

    it('is not available to consultores', function () {
        $this->actingAs(User::factory()->consultor()->create())
            ->get(route('admin.relatorios.faturas.quadro'))
            ->assertForbidden();
    });

    it('generates a missing charge and stays on the board when asked to', function () {
        $bill = readyBill(['review_status' => 'approved', 'reviewed_at' => now()]);

        $this->actingAs($this->admin)
            ->from(route('admin.relatorios.faturas.quadro'))
            ->post(route('admin.financeiro.cobrancas.generate-from-bill', $bill->id), ['stay' => true])
            ->assertRedirect(route('admin.relatorios.faturas.quadro'))
            ->assertSessionHas('success');

        expect(CustomerCharge::query()->where('concessionaire_bill_id', $bill->id)->exists())->toBeTrue();
    });
});
