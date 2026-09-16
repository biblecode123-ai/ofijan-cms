<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Referrals table — tracks which promoter referred which user, plus the
 * revenue/commission derived from each referral.
 *
 * NOTE: REFERRALS_DATABASE_SCHEMA.md describes a points-based `referrals`
 * table (referrer_id, points_awarded, ...) for the gamification feature.
 * If that table is already deployed, run the ALTER snippet from
 * docs/deploy-promoter-dashboard.md instead of this migration.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('referrals', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('promoter_id');
            $table->unsignedBigInteger('referred_user_id');
            $table->string('referral_code', 32)->nullable();
            $table->string('status', 20)->default('pending'); // pending|completed|cancelled
            $table->string('source', 50)->nullable();          // campaign / channel
            $table->string('campaign', 100)->nullable();
            $table->decimal('revenue_generated', 12, 2)->default(0);
            $table->decimal('commission_amount', 12, 2)->default(0);
            $table->boolean('is_premium')->default(false);
            $table->timestamp('converted_at')->nullable();
            $table->timestamps();

            $table->foreign('promoter_id')->references('id')->on('promoters')->onDelete('cascade');
            $table->foreign('referred_user_id')->references('id')->on('users')->onDelete('cascade');

            $table->index('promoter_id');
            $table->index('referred_user_id');
            $table->index('status');
            $table->index('referral_code');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('referrals');
    }
};
