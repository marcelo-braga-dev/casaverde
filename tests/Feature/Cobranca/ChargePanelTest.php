<?php

use App\Models\Cliente\ClientProfile;
use App\Models\Cobranca\CustomerCharge;
use App\Models\Pagamento\PaymentSlip;
use App\Models\Users\User;
use Inertia\Testing\AssertableInertia as Assert;

describe('Painel da cobrança e boletos/Pix integrados', function () {

    beforeEach(function () {
        $this->consultor = User::factory()->consultor()->create();
        $this->client = ClientProfile::factory()->create(['consultor_user_id' => $this->consultor->id]);
        $this->charge = CustomerCharge::factory()->open()->create(['client_profile_id' => $this->client->id, 'final_amount' => 250]);
        $this->foreignCharge = CustomerCharge::factory()->open()->create();
    });

    it('returns the charge panel with what can be done', function () {
        PaymentSlip::factory()->create(['customer_charge_id' => $this->charge->id, 'status' => 'expired', 'payment_method' => 'pix']);

        $this->actingAs($this->consultor)
            ->getJson(route('admin.financeiro.cobrancas.painel', $this->charge))
            ->assertOk()
            ->assertJsonPath('charge.id', $this->charge->id)
            ->assertJsonPath('charge.final_amount', 250)
            ->assertJsonPath('active_slip', null)
            ->assertJsonPath('slips.0.status', 'expired')
            ->assertJsonPath('can.generate', true);
    });

    it('does not open the panel of another consultor charge', function () {
        $this->actingAs($this->consultor)
            ->getJson(route('admin.financeiro.cobrancas.painel', $this->foreignCharge))
            ->assertForbidden();
    });

    it('batch generation ignores charges outside the portfolio', function () {
        $this->actingAs($this->consultor)
            ->post(route('admin.financeiro.pagamentos.generate-batch'), ['ids' => [$this->foreignCharge->id], 'payment_method' => 'pix'])
            ->assertRedirect()
            ->assertSessionHas('error');

        expect(PaymentSlip::query()->where('customer_charge_id', $this->foreignCharge->id)->exists())->toBeFalse();
    });

    it('batch generation stops with a clear message when there is no Mercado Pago account', function () {
        $this->actingAs($this->consultor)
            ->post(route('admin.financeiro.pagamentos.generate-batch'), ['ids' => [$this->charge->id], 'payment_method' => 'pix'])
            ->assertSessionHas('error', 'Nenhuma conta do Mercado Pago ativa configurada.');
    });

    it('shows the boletos e Pix view with its summary', function () {
        PaymentSlip::factory()->create(['customer_charge_id' => $this->charge->id, 'status' => 'generated', 'amount' => 250]);

        $this->actingAs($this->consultor)
            ->get(route('admin.financeiro.pagamentos.index', ['status' => 'active']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('payments.data', 1)
                ->where('summary.awaiting_count', 1)
                ->where('summary.awaiting_amount', 250));
    });

    it('flags open charges on the board with the data for the quick actions', function () {
        PaymentSlip::factory()->create([
            'customer_charge_id' => $this->charge->id,
            'status' => 'generated',
            'payment_method' => 'pix',
            'pix_copy_paste' => '000201pix',
        ]);

        $this->actingAs($this->consultor)
            ->get(route('admin.financeiro.cobrancas.quadro'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('charges.0.slip.state', 'active')
                ->where('charges.0.slip.pix_copy_paste', '000201pix'));
    });
});
