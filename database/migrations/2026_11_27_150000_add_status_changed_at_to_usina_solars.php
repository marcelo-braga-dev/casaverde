<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// Data da última mudança de etapa no quadro de usinas (implantação ou situação operacional).
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('usina_solars', function (Blueprint $table) {
            $table->timestamp('status_changed_at')->nullable()->after('operational_status');
        });

        DB::table('usina_solars')->update([
            'status_changed_at' => DB::raw('COALESCE(onboarding_stage_changed_at, updated_at, created_at)'),
        ]);
    }

    public function down(): void
    {
        Schema::table('usina_solars', function (Blueprint $table) {
            $table->dropColumn('status_changed_at');
        });
    }
};
