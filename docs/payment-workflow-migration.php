<?php
/**
 * Payment Workflow System — Database Migration Schema
 *
 * Run: php artisan migrate
 *
 * These migrations create the tables needed for the manual payment workflow:
 *   subscription_plans  →  payment_requests  →  payment_audit_logs
 *
 * ─── Status Flow ───────────────────────────────────────────
 * draft → pending → approved → premium_activated
 *                → rejected
 *                → re_upload_requested → pending
 *
 * ─── Table Relationships ──────────────────────────────────
 * payment_requests.user_id          → users.id
 * payment_requests.reviewed_by      → users.id
 * payment_requests.subscription_id  → subscriptions.id (after approval)
 * payment_audit_logs.payment_request_id → payment_requests.id
 * payment_audit_logs.actor_id       → users.id
 */

// ============================================================
// Migration 1: Create subscription_plans table
// ============================================================
Schema::create('subscription_plans', function (Blueprint $table) {
    $table->id();
    $table->string('name', 100);                      // e.g. "Premium Monthly"
    $table->string('slug', 100)->unique();             // e.g. "premium-monthly"
    $table->decimal('price', 10, 2);                   // ETB 200
    $table->string('currency', 3)->default('ETB');
    $table->unsignedSmallInteger('duration_days');     // 30
    $table->text('description')->nullable();
    $table->json('features')->nullable();              // ["Unlimited Questions", "AI Features", ...]
    $table->boolean('is_active')->default(true);
    $table->timestamps();
});

// Seed default plans
DB::table('subscription_plans')->insert([
    [
        'name'          => 'Premium Monthly',
        'slug'          => 'premium-monthly',
        'price'         => 200.00,
        'currency'      => 'ETB',
        'duration_days' => 30,
        'description'   => 'Unlock unlimited questions, AI-powered features, and premium mock exams.',
        'features'      => json_encode([
            'Unlimited Questions',
            'AI-Powered Features',
            'Premium Mock Exams',
            'Detailed Analytics',
            'Priority Support',
        ]),
        'is_active'     => true,
        'created_at'    => now(),
        'updated_at'    => now(),
    ],
]);

// ============================================================
// Migration 2: Create payment_requests table
// ============================================================
Schema::create('payment_requests', function (Blueprint $table) {
    $table->id();
    $table->foreignId('user_id')->constrained()->onDelete('cascade');
    $table->foreignId('subscription_plan_id')->constrained()->onDelete('cascade');

    // Who reviewed it (admin)
    $table->foreignId('reviewed_by')->nullable()->constrained('users')->onDelete('set null');

    // Subscription created after approval
    $table->foreignId('subscription_id')->nullable()->constrained('subscriptions')->onDelete('set null');

    // ─── Payment Information ──────────────────────────────
    $table->string('payment_method', 50);              // Telebirr, CBE Birr, Bank Transfer
    $table->string('transaction_id', 100);             // Student-provided transaction ID
    $table->string('receipt_path', 255);               // Uploaded receipt image path
    $table->decimal('amount', 10, 2);                  // ETB 200.00
    $table->string('currency', 3)->default('ETB');
    $table->date('payment_date');

    // ─── Status ──────────────────────────────────────────
    $table->enum('status', [
        'draft',
        'pending',
        'approved',
        'rejected',
        're_upload_requested',
        'premium_activated',
    ])->default('pending');

    // ─── Admin Review ────────────────────────────────────
    $table->text('admin_notes')->nullable();
    $table->string('rejection_reason', 100)->nullable(); // fake_receipt, incorrect_amount, duplicate, payment_not_found, other
    $table->timestamp('reviewed_at')->nullable();

    // ─── Re-upload Tracking ──────────────────────────────
    $table->text('re_upload_reason')->nullable();       // Why admin requested re-upload
    $table->string('new_receipt_path', 255)->nullable(); // Re-uploaded receipt
    $table->timestamp('re_uploaded_at')->nullable();

    // ─── Premium Activation after approval ──────────────
    $table->timestamp('premium_activated_at')->nullable();
    $table->date('premium_start_date')->nullable();
    $table->date('premium_expiry_date')->nullable();

    // ─── Student Notes ───────────────────────────────────
    $table->text('student_notes')->nullable();

    $table->timestamps();
    $table->softDeletes(); // Keep audit trail even if deleted

    // Indexes for fast queries
    $table->index('status');
    $table->index(['user_id', 'status']);
    $table->index('created_at');
});

// ============================================================
// Migration 3: Create payment_audit_logs table
// ============================================================
Schema::create('payment_audit_logs', function (Blueprint $table) {
    $table->id();
    $table->foreignId('payment_request_id')->constrained()->onDelete('cascade');
    $table->foreignId('actor_id')->constrained('users')->onDelete('cascade');

    $table->string('event', 50);               // payment_submitted, receipt_re_uploaded,
                                               // approved, rejected, premium_activated
    $table->json('payload')->nullable();       // {old_status, new_status, admin_notes, ...}
    $table->string('ip_address', 45)->nullable();
    $table->timestamps();

    $table->index('event');
    $table->index('created_at');
});
