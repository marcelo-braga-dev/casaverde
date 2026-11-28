<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Base do intervalo de sincronização com o Mercado Pago: antes todo slip ativo era
// consultado a cada 5 minutos, o que não escala (HTTP 429).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payment_slips', function (Blueprint $table) {
            $table->timestamp('last_synced_at')->nullable()->after('generated_at');
            $table->index(['status', 'last_synced_at']);
        });
    }

    public function down(): void
    {
        Schema::table('payment_slips', function (Blueprint $table) {
            $table->dropIndex(['status', 'last_synced_at']);
            $table->dropColumn('last_synced_at');
        });
    }
};
