<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('seller_applications', function (Blueprint $table) {
            // What the admin asked for, until the applicant uploads it.
            $table->json('document_request')->nullable();
            $table->json('documents')->nullable();
        });

        Schema::table('settings', function (Blueprint $table) {
            // Delivery zones and long fee lists do not fit in 255 characters.
            $table->text('value')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('seller_applications', function (Blueprint $table) {
            $table->dropColumn(['document_request', 'documents']);
        });
    }
};
