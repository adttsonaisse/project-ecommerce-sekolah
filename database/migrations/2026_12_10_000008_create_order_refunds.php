<?php

use App\Enums\PaymentStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Databases made before refunds existed do not know the new status.
        foreach (['orders', 'order_items'] as $name) {
            Schema::table($name, function (Blueprint $table) {
                $table->enum('payment_status', PaymentStatus::values())->default(PaymentStatus::Unpaid->value)->change();
            });
        }

        Schema::create('order_refunds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_item_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedInteger('amount');
            $table->string('reason', 1000);
            $table->string('status', 20)->index();
            $table->string('response', 1000)->nullable();
            $table->foreignId('paid_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_refunds');

        foreach (['orders', 'order_items'] as $name) {
            DB::table($name)->where('payment_status', 'refunded')->update(['payment_status' => 'rejected']);

            Schema::table($name, function (Blueprint $table) {
                $table->enum('payment_status', ['unpaid', 'pending_confirmation', 'paid', 'rejected'])->default('unpaid')->change();
            });
        }
    }
};
