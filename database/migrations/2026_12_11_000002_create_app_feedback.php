<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('app_feedback', function (Blueprint $table) {
            $table->id();
            // Empty when it was sent without a name, or the account is gone.
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('role', 32);
            $table->string('type', 32)->nullable();
            $table->unsignedTinyInteger('rating')->nullable();
            $table->string('message', 1000)->nullable();
            $table->string('photo_path')->nullable();
            $table->string('page', 100)->nullable();
            $table->string('device', 16)->nullable();
            // The activity that made the popup ask; empty when sent from the button.
            $table->string('trigger', 64)->nullable();
            $table->timestamp('telegram_sent_at')->nullable();
            $table->timestamps();

            $table->index('created_at');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('feedback_asked_at')->nullable();
            $table->boolean('feedback_muted')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['feedback_asked_at', 'feedback_muted']));
        Schema::dropIfExists('app_feedback');
    }
};
