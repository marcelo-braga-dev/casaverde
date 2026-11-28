<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

// O vínculo pela ficha do cliente gravava só o percentual: allocated_energy_kwh ficava
// zerado e a ocupação das usinas (energia_alocada_kwh/energia_saldo_kwh) nunca mudava.
return new class extends Migration
{
    public function up(): void
    {
        DB::table('client_usina_links')
            ->join('consumer_units', 'consumer_units.id', '=', 'client_usina_links.consumer_unit_id')
            ->where('client_usina_links.is_active', true)
            ->where('client_usina_links.status', 'active')
            ->where(fn ($q) => $q->whereNull('client_usina_links.allocated_energy_kwh')->orWhere('client_usina_links.allocated_energy_kwh', 0))
            ->select('client_usina_links.id', 'client_usina_links.consumption_percentage', 'consumer_units.consumo_previsto_kwh_mes')
            ->orderBy('client_usina_links.id')
            ->get()
            ->each(fn ($link) => DB::table('client_usina_links')->where('id', $link->id)->update([
                'allocated_energy_kwh' => round((float) $link->consumo_previsto_kwh_mes * (float) ($link->consumption_percentage ?? 100) / 100, 3),
            ]));

        DB::table('usina_solars')->orderBy('id')->select('id', 'energia_disponivel_kwh')->get()->each(function ($usina) {
            $allocated = (float) DB::table('client_usina_links')
                ->where('usina_id', $usina->id)
                ->where('is_active', true)
                ->where('status', 'active')
                ->sum('allocated_energy_kwh');

            DB::table('usina_solars')->where('id', $usina->id)->update([
                'energia_alocada_kwh' => $allocated,
                'energia_saldo_kwh' => max(0, (float) $usina->energia_disponivel_kwh - $allocated),
            ]);
        });
    }

    public function down(): void
    {
        // Só dados recalculados: nada a desfazer.
    }
};
