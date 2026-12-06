<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('expires_at')->nullable()->after('up_jurusan_id')->index();
        });

        Schema::table('school_members', function (Blueprint $table) {
            $table->timestamp('expires_at')->nullable()->after('user_id');
            $table->timestamp('graduated_at')->nullable()->after('expires_at');

            $table->index(['position_id', 'expires_at']);
            $table->index(['graduated_at']);
        });
    }

    public function down(): void
    {
        Schema::table('school_members', function (Blueprint $table) {
            $table->dropIndex(['position_id', 'expires_at']);
            $table->dropIndex(['graduated_at']);
            $table->dropColumn(['expires_at', 'graduated_at']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['expires_at']);
            $table->dropColumn('expires_at');
        });
    }
};
