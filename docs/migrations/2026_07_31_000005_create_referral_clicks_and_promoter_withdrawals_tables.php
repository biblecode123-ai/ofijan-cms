<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Supporting tables required by the promoter dashboard queries:
 *
 *   1. referral_clicks       — powers the Click Trend chart and total_visitors
 *                              (unique IP) metric. One row per referral-link click.
 *   2. promoter_withdrawals  — withdrawal requests (frontend:
 *                              promoterApi.getWithdrawals / withdraw/request,
 *                              admin approve/reject/pay).
 *
 * The dashboard degrades gracefully without them (zeros), but they are
 * recommended for full analytics and the withdrawals feature.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('referral_clicks', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('promoter_id')->nullable();
            $table->unsignedBigInteger('referral_id')->nullable();
            $table->string('click_ip', 45)->nullable();
            $table->string('user_agent', 500)->nullable();
            $table->boolean('converted')->default(false);
            $table->unsignedBigInteger('converted_user_id')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->foreign('promoter_id')->references('id')->on('promoters')->onDelete('cascade');
            $table->foreign('referral_id')->references('id')->on('referrals')->onDelete('set null');
            $table->foreign('converted_user_id')->references('id')->on('users')->onDelete('set null');

            $table->index('promoter_id');
            $table->index('converted');
            $table->index('created_at');
        });

        Schema::create('promoter_withdrawals', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('promoter_id');
            $table->decimal('amount', 12, 2);
            $table->string('status', 20)->default('pending'); // pending|approved|rejected|paid
            $table->string('transaction_reference', 100)->nullable();
            $table->json('bank_details')->nullable();
            $table->timestamps();

            $table->foreign('promoter_id')->references('id')->on('promoters')->onDelete('cascade');

            $table->index('promoter_id');
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('promoter_withdrawals');
        Schema::dropIfExists('referral_clicks');
    }
};
