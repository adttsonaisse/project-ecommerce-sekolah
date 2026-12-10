<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        foreach (['users', 'up_jurusans'] as $owner) {
            Schema::table($owner, function (Blueprint $table) {
                // Paused with no end means "until I resume".
                $table->timestamp('sales_paused_at')->nullable();
                $table->timestamp('sales_paused_until')->nullable();
                $table->string('sales_pause_message')->nullable();
            });
        }

        Schema::create('stock_receipts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $table->string('supplier')->nullable();
            $table->date('received_on');
            $table->unsignedBigInteger('total_cost')->default(0);
            $table->string('photo_path')->nullable();
            $table->timestamps();

            $table->index(['seller_id', 'received_on']);
        });

        Schema::create('stock_receipt_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('stock_receipt_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('product_variant_id')->nullable()->constrained()->nullOnDelete();
            $table->string('product_name');
            $table->unsignedInteger('quantity');
            $table->unsignedInteger('unit_cost')->default(0);
        });

        Schema::table('order_conversations', function (Blueprint $table) {
            $table->timestamp('buyer_muted_at')->nullable();
            $table->timestamp('seller_muted_at')->nullable();
            $table->timestamp('resolved_at')->nullable();
        });

        Schema::create('chat_blocks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('blocker_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('blocked_id')->constrained('users')->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['blocker_id', 'blocked_id']);
        });

        Schema::create('user_reports', function (Blueprint $table) {
            $table->id();
            $table->foreignId('reporter_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('reported_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('order_conversation_id')->nullable()->constrained()->nullOnDelete();
            $table->string('reason', 1000);
            $table->timestamp('closed_at')->nullable();
            $table->foreignId('closed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['closed_at', 'created_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('user_reports');
        Schema::dropIfExists('chat_blocks');
        Schema::table('order_conversations', fn (Blueprint $table) => $table->dropColumn(['buyer_muted_at', 'seller_muted_at', 'resolved_at']));
        Schema::dropIfExists('stock_receipt_items');
        Schema::dropIfExists('stock_receipts');

        foreach (['users', 'up_jurusans'] as $owner) {
            Schema::table($owner, fn (Blueprint $table) => $table->dropColumn(['sales_paused_at', 'sales_paused_until', 'sales_pause_message']));
        }
    }
};
