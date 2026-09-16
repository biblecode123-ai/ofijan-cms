<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Promoters table — one row per user with role = 'promoter'.
 *
 * Links a users record to its promoter profile. The `code` is the
 * unique referral code used in share links (?ref=CODE).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('promoters', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('user_id')->unique();
            $table->string('code', 32)->unique();
            $table->decimal('commission_rate', 5, 2)->default(10.00);
            $table->string('status', 20)->default('active'); // active|pending|suspended|inactive
            $table->unsignedBigInteger('approved_by')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();

            $table->foreign('user_id')->references('id')->on('users')->onDelete('cascade');
            $table->foreign('approved_by')->references('id')->on('users')->onDelete('set null');

            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('promoters');
    }
};
