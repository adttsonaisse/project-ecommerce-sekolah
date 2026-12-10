<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('store_consignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            // Null for people without an account, such as parents and alumni.
            $table->foreignId('consignor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('consignor_name');
            $table->string('consignor_type', 20);
            // Made once the agreement is active, so every sale of it counts.
            $table->foreignId('product_id')->nullable()->unique()->constrained()->nullOnDelete();
            $table->string('product_name', 100);
            $table->unsignedInteger('price');
            $table->unsignedInteger('daily_quantity');
            $table->unsignedTinyInteger('commission_rate')->nullable();
            $table->string('unsold', 20)->nullable();
            $table->string('status', 20)->index();
            $table->string('note', 500)->nullable();
            $table->string('response', 1000)->nullable();
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();
        });

        Schema::create('store_consignment_payouts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('store_consignment_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('amount');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('store_consignment_payouts');
        Schema::dropIfExists('store_consignments');
    }
};
