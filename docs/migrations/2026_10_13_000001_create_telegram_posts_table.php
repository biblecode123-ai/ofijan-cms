<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Migration for Telegram Scheduled Posts and Publications.
 *
 * Persists scheduled broadcasts, quiz polls, and announcements
 * to be processed automatically by the minute scheduler.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('telegram_posts', function (Blueprint $table) {
            $table->id();
            $table->string('title', 255);
            $table->text('message')->nullable();
            $table->string('chat_id', 128)->index();
            $table->unsignedBigInteger('department_id')->nullable()->index();
            $table->string('post_type', 32)->default('message'); // 'message' | 'quiz'
            $table->json('poll_options')->nullable();
            $table->unsignedSmallInteger('correct_option_id')->nullable()->default(0);
            $table->text('explanation')->nullable();
            
            // Scheduling and Timezone
            $table->timestamp('scheduled_at')->nullable()->index();
            $table->string('timezone', 64)->default('Africa/Addis_Ababa');
            
            // State Machine & Concurrency Locking
            // draft | scheduled | processing | published | failed | canceled
            $table->string('status', 32)->default('scheduled')->index();
            $table->timestamp('locked_at')->nullable();
            $table->string('locked_by', 64)->nullable();
            
            // Publication outcome
            $table->timestamp('published_at')->nullable()->index();
            $table->string('telegram_message_id', 64)->nullable();
            $table->text('error_message')->nullable();
            $table->unsignedTinyInteger('retry_count')->default(0);
            $table->unsignedTinyInteger('max_retries')->default(3);
            $table->timestamp('next_retry_at')->nullable()->index();
            $table->json('metadata')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            
            $table->timestamps();

            // Composite indexes for fast scheduler polling
            $table->index(['status', 'scheduled_at']);
            $table->index(['status', 'next_retry_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('telegram_posts');
    }
};
