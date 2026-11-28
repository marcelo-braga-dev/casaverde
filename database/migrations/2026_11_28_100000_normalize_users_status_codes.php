<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

// StatusUser valia 'ativo'/'bloqueado' (default da coluna e usuários criados na emissão de
// contrato), mas o sistema só reconhece '1' (ativo) e '0' (bloqueado).
return new class extends Migration
{
    public function up(): void
    {
        DB::table('users')->where('status', 'ativo')->update(['status' => '1']);
        DB::table('users')->where('status', 'bloqueado')->update(['status' => '0']);

        Schema::table('users', function (Blueprint $table) {
            $table->string('status')->default('1')->change();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('status')->default('ativo')->change();
        });
    }
};
