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
        Schema::table('users', function (Blueprint $table) {
            $table->string('avatar_path')->nullable()->after('phone');
        });

        Schema::table('cart_items', function (Blueprint $table) {
            $table->string('note')->nullable()->after('quantity');
        });

        Schema::table('order_items', function (Blueprint $table) {
            $table->string('buyer_note')->nullable()->after('variant_name');
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->json('photos')->nullable()->after('comment');
            $table->boolean('is_anonymous')->default(false)->after('photos');
        });

        Schema::table('order_messages', function (Blueprint $table) {
            $table->string('photo_path')->nullable()->after('body');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('order_messages', fn (Blueprint $table) => $table->dropColumn('photo_path'));
        Schema::table('reviews', fn (Blueprint $table) => $table->dropColumn(['photos', 'is_anonymous']));
        Schema::table('order_items', fn (Blueprint $table) => $table->dropColumn('buyer_note'));
        Schema::table('cart_items', fn (Blueprint $table) => $table->dropColumn('note'));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('avatar_path'));
    }
};
