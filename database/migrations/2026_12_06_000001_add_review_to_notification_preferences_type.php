<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $driver = DB::getDriverName();

        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            DB::statement(
                "ALTER TABLE notification_preferences MODIFY type ENUM('order', 'stock', 'product', 'review', 'payment', 'system', 'promotion') NOT NULL"
            );

            return;
        }

        if ($driver === 'sqlite') {
            Schema::create('notification_preferences_tmp', function (Blueprint $table): void {
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->enum('type', ['order', 'stock', 'product', 'review', 'payment', 'system', 'promotion']);
                $table->boolean('in_app_enabled')->default(true);
                $table->boolean('email_enabled')->default(false);
                $table->timestamps();
            });

            DB::statement(
                'INSERT INTO notification_preferences_tmp (user_id, type, in_app_enabled, email_enabled, created_at, updated_at) SELECT user_id, type, in_app_enabled, email_enabled, created_at, updated_at FROM notification_preferences'
            );

            Schema::drop('notification_preferences');
            Schema::rename('notification_preferences_tmp', 'notification_preferences');

            Schema::table('notification_preferences', function (Blueprint $table): void {
                $table->index('type');
                $table->unique(['user_id', 'type']);
            });
        }
    }

    public function down(): void
    {
        $driver = DB::getDriverName();

        DB::table('notification_preferences')->where('type', 'review')->delete();

        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            DB::statement(
                "ALTER TABLE notification_preferences MODIFY type ENUM('order', 'stock', 'product', 'payment', 'system', 'promotion') NOT NULL"
            );

            return;
        }

        if ($driver === 'sqlite') {
            Schema::create('notification_preferences_tmp', function (Blueprint $table): void {
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->enum('type', ['order', 'stock', 'product', 'payment', 'system', 'promotion']);
                $table->boolean('in_app_enabled')->default(true);
                $table->boolean('email_enabled')->default(false);
                $table->timestamps();
            });

            DB::statement(
                'INSERT INTO notification_preferences_tmp (user_id, type, in_app_enabled, email_enabled, created_at, updated_at) SELECT user_id, type, in_app_enabled, email_enabled, created_at, updated_at FROM notification_preferences'
            );

            Schema::drop('notification_preferences');
            Schema::rename('notification_preferences_tmp', 'notification_preferences');

            Schema::table('notification_preferences', function (Blueprint $table): void {
                $table->index('type');
                $table->unique(['user_id', 'type']);
            });
        }
    }
};
