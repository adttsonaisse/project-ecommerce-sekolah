<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('up_jurusan_shifts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('up_jurusan_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamp('started_at')->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->unsignedInteger('transactions');
            $table->unsignedInteger('online_orders');
            $table->unsignedBigInteger('expected_cash');
            $table->unsignedBigInteger('counted_cash');
            $table->timestamps();

            $table->index(['user_id', 'up_jurusan_id', 'ended_at']);
        });

        Schema::table('up_jurusan_pos_sales', function (Blueprint $table) {
            $table->foreignId('buyer_id')->nullable()->after('user_id')->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('up_jurusan_pos_sales', fn (Blueprint $table) => $table->dropConstrainedForeignId('buyer_id'));
        Schema::dropIfExists('up_jurusan_shifts');
    }
};
