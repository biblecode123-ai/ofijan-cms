<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * Creates 4 tables for the study plan system:
     *   1. study_plans       — Core table (one per student)
     *   2. study_plan_tasks  — Topics/tasks within a plan (the learning schedule)
     *   3. study_sessions    — Student study sessions (tracks time spent)
     *   4. study_quizzes     — Quizzes taken within a plan
     *
     * Run: php artisan migrate
     * Rollback: php artisan migrate:rollback --step=1
     */
    public function up(): void
    {
        // ──────────────────────────────────────────
        //  1. study_plans
        // ──────────────────────────────────────────
        Schema::create('study_plans', function (Blueprint $table) {
            $table->id();

            // Student — the user this plan belongs to
            $table->foreignId('student_id')
                  ->constrained('users')
                  ->cascadeOnDelete();

            // Purpose (e.g. "Exit Exam", "Civil Service", "Medical Licensing")
            $table->string('purpose', 255);
            $table->string('purpose_label', 255)->nullable();

            // Exam type (e.g. "Licensing", "Entrance", "Competency")
            $table->string('exam_type', 255)->nullable();

            // Dates
            $table->date('exam_date')->nullable();
            $table->date('start_date')->nullable();
            $table->integer('target_duration_days')->nullable();
            $table->integer('duration_days')->nullable();
            $table->date('expected_completion_date')->nullable();

            // Progress
            $table->integer('current_progress')->default(0)
                  ->comment('Percentage 0–100');

            // Status — matches frontend StudyPlan.status union type
            $table->string('status', 20)->default('active')
                  ->comment('active|completed|paused|cancelled|expired');
            $table->string('status_label', 255)->nullable();

            // Extra metadata
            $table->string('institution', 255)->nullable();
            $table->string('stream', 255)->nullable();
            $table->json('selected_courses')->nullable();
            $table->integer('daily_study_goal')->nullable()
                  ->comment('Minutes per day');
            $table->integer('target_study_days')->nullable();
            $table->integer('current_streak')->default(0);

            // Extra JSON fields for flexibility
            $table->json('targets')->nullable();
            $table->json('availabilities')->nullable();

            // Timestamps
            $table->timestamps();
            $table->timestamp('last_activity_at')->nullable()
                  ->useCurrentOnUpdate();

            // Indexes for the filter queries in the controller
            $table->index('status');
            $table->index('student_id');
            $table->index('current_progress');
            $table->index('created_at');
            $table->index('updated_at');
        });

        // ──────────────────────────────────────────
        //  2. study_plan_tasks
        // ──────────────────────────────────────────
        Schema::create('study_plan_tasks', function (Blueprint $table) {
            $table->id();

            $table->foreignId('study_plan_id')
                  ->constrained('study_plans')
                  ->cascadeOnDelete();

            // Task content
            $table->string('title', 255);
            $table->text('description')->nullable();
            $table->string('status', 20)->default('pending')
                  ->comment('pending|in_progress|completed|skipped');
            $table->integer('order')->default(0);

            // Scheduling
            $table->date('scheduled_date')->nullable();
            $table->time('start_time')->nullable();
            $table->time('end_time')->nullable();

            // Course/chapter/topic references (for the learning timeline)
            $table->string('course_name', 255)->nullable();
            $table->foreignId('course_id')->nullable()->constrained('courses')->nullOnDelete();
            $table->string('chapter_name', 255)->nullable();
            $table->foreignId('chapter_id')->nullable()->constrained('chapters')->nullOnDelete();
            $table->foreignId('topic_id')->nullable()->constrained('topics')->nullOnDelete();
            $table->foreignId('subtopic_id')->nullable()->constrained('subtopics')->nullOnDelete();
            $table->string('task_type', 50)->nullable()
                  ->comment('reading|practice|quiz|review');

            // Study stats for this task
            $table->integer('questions_count')->default(0);
            $table->integer('questions_answered')->default(0);
            $table->integer('correct_answers')->default(0);
            $table->decimal('average_score', 5, 2)->nullable()
                  ->comment('0.00–100.00');
            $table->integer('estimated_reading_time')->nullable()
                  ->comment('Minutes');

            // Study notes
            $table->foreignId('study_note_id')->nullable()->constrained('study_notes')->nullOnDelete();
            $table->boolean('has_study_notes')->default(false);

            // Completion
            $table->timestamp('completed_at')->nullable();

            $table->timestamps();

            $table->index('study_plan_id');
            $table->index('status');
            $table->index('order');
            $table->index('scheduled_date');
        });

        // ──────────────────────────────────────────
        //  3. study_sessions
        // ──────────────────────────────────────────
        Schema::create('study_sessions', function (Blueprint $table) {
            $table->id();

            $table->foreignId('student_id')
                  ->constrained('users')
                  ->cascadeOnDelete();
            $table->foreignId('study_plan_id')
                  ->constrained('study_plans')
                  ->cascadeOnDelete();

            // Session timing
            $table->timestamp('start_time')->nullable();
            $table->timestamp('end_time')->nullable();
            $table->integer('duration_minutes')->nullable();

            // Session metadata
            $table->json('topics_covered')->nullable();
            $table->text('notes')->nullable();
            $table->string('status', 20)->default('active')
                  ->comment('active|completed|interrupted');

            $table->timestamps();

            $table->index('study_plan_id');
            $table->index('student_id');
            $table->index('start_time');
        });

        // ──────────────────────────────────────────
        //  4. study_quizzes
        // ──────────────────────────────────────────
        Schema::create('study_quizzes', function (Blueprint $table) {
            $table->id();

            $table->foreignId('study_plan_id')
                  ->constrained('study_plans')
                  ->cascadeOnDelete();
            $table->foreignId('student_id')
                  ->constrained('users')
                  ->cascadeOnDelete();

            // Quiz metadata
            $table->string('title', 255);
            $table->text('description')->nullable();
            $table->string('difficulty', 20)->default('medium')
                  ->comment('easy|medium|hard');
            $table->string('status', 20)->default('pending')
                  ->comment('pending|completed|failed');

            // Scoring
            $table->integer('questions_count')->default(0);
            $table->integer('correct_answers')->default(0);
            $table->decimal('score', 5, 2)->nullable()
                  ->comment('Percentage 0.00–100.00');

            $table->timestamps();

            $table->index('study_plan_id');
            $table->index('student_id');
            $table->index('status');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('study_quizzes');
        Schema::dropIfExists('study_sessions');
        Schema::dropIfExists('study_plan_tasks');
        Schema::dropIfExists('study_plans');
    }
};
