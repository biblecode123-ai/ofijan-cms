<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Commissions table — every commission earned by a promoter.
 *
 * status lifecycle: pending -> approved -> paid  (or -> cancelled)
 * `amount` is the commission the promoter earns; `revenue_amount` is the
 * underlying purchase/revenue it was calculated from.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('commissions', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('promoter_id');
            $table->unsignedBigInteger('referral_id')->nullable();
            $table->unsignedBigInteger('user_id')->nullable(); // referred user
            $table->string('type', 30)->default('signup');     // signup|premium_conversion|recurring
            $table->decimal('amount', 12, 2)->default(0);
            $table->decimal('revenue_amount', 12, 2)->nullable();
            $table->decimal('commission_percentage', 5, 2)->nullable();
            $table->text('description')->nullable();
            $table->string('status', 20)->default('pending');  // pending|approved|paid|cancelled
            $table->timestamp('approved_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();

            $table->foreign('promoter_id')->references('id')->on('promoters')->onDelete('cascade');
            $table->foreign('referral_id')->references('id')->on('referrals')->onDelete('set null');
            $table->foreign('user_id')->references('id')->on('users')->onDelete('set null');

            $table->index('promoter_id');
            $table->index('status');
            $table->index('type');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('commissions');
    }
};
