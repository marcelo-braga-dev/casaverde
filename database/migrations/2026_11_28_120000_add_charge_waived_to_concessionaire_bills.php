<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Fatura aprovada que não deve ser cobrada (cobrança cancelada em definitivo): a rotina de
// geração e o quadro de faturas deixam de tratá-la como pendente.
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('concessionaire_bills', function (Blueprint $table) {
            $table->timestamp('charge_waived_at')->nullable()->after('reviewed_at');
            $table->foreignId('charge_waived_by_user_id')->nullable()->after('charge_waived_at')
                ->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('concessionaire_bills', function (Blueprint $table) {
            $table->dropConstrainedForeignId('charge_waived_by_user_id');
            $table->dropColumn('charge_waived_at');
        });
    }
};
