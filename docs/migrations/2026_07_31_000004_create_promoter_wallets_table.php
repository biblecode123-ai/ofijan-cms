<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Promoter wallets — financial balance per promoter.
 *
 *   balance         = approved, withdrawable amount
 *   pending_balance = earned but not yet approved
 *   total_earned    = lifetime commission earned
 *   total_withdrawn = lifetime amount withdrawn/paid out
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('promoter_wallets', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('promoter_id')->unique();
            $table->decimal('balance', 12, 2)->default(0);
            $table->decimal('pending_balance', 12, 2)->default(0);
            $table->decimal('total_earned', 12, 2)->default(0);
            $table->decimal('total_withdrawn', 12, 2)->default(0);
            $table->timestamps();

            $table->foreign('promoter_id')->references('id')->on('promoters')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('promoter_wallets');
    }
};
