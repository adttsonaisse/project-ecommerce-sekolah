<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('up_jurusans', function (Blueprint $table) {
            $table->string('photo_path')->nullable();
            $table->string('category', 60)->nullable();
            $table->string('location', 120)->nullable();
            // Null means no set hours: always open.
            $table->json('opening_hours')->nullable();
            $table->string('pre_order_cutoff', 5)->nullable();
            $table->boolean('allows_pre_orders')->default(true);
            $table->boolean('accepts_consignment')->default(true);
        });

        Schema::table('users', function (Blueprint $table) {
            // Null means full access.
            $table->json('picket_access')->nullable();
            $table->boolean('must_change_password')->default(false);
        });

        Schema::table('up_jurusan_consignments', function (Blueprint $table) {
            $table->json('change_request')->nullable();
        });

        Schema::create('picket_duties', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // Monday of the one week this row is for; null repeats weekly.
            $table->date('week_start')->nullable();
            $table->unsignedTinyInteger('weekday');
            // Null hours mean a day off.
            $table->string('starts_at', 5)->nullable();
            $table->string('ends_at', 5)->nullable();
            $table->timestamps();

            $table->index(['user_id', 'week_start']);
        });

        Schema::create('up_jurusan_semesters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('up_jurusan_id')->constrained()->cascadeOnDelete();
            $table->foreignId('closed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name');
            $table->timestamp('closed_at')->nullable();
            $table->json('summary');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('up_jurusan_semesters');
        Schema::dropIfExists('picket_duties');
        Schema::table('up_jurusan_consignments', fn (Blueprint $table) => $table->dropColumn('change_request'));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['picket_access', 'must_change_password']));
        Schema::table('up_jurusans', fn (Blueprint $table) => $table->dropColumn([
            'photo_path', 'category', 'location', 'opening_hours', 'pre_order_cutoff', 'allows_pre_orders', 'accepts_consignment',
        ]));
    }
};
