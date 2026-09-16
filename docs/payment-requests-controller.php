<?php

namespace App\Http\Controllers\Api;

use App\Models\PaymentRequest;
use App\Models\Subscription;
use App\Models\SubscriptionPlan;
use App\Models\PaymentAuditLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Notification;

/**
 * Payment Request Controller
 *
 * Full manual payment workflow:
 *   Student selects plan → submits receipt → admin reviews →
 *   approve/reject/re-upload → premium activation
 *
 * ─── API Routes ──────────────────────────────────────────
 *
 * // ─── Student-facing ─────────────────────────────────
 * GET    /api/v1/subscription-plans           → indexPlans
 * POST   /api/v1/payment-requests             → store
 * GET    /api/v1/payment-requests             → myRequests
 * GET    /api/v1/payment-requests/{id}        → show
 * POST   /api/v1/payment-requests/{id}/re-upload → reUpload
 *
 * // ─── Admin-facing ───────────────────────────────────
 * GET    /api/v1/admin/payment-requests       → adminIndex
 * GET    /api/v1/admin/payment-requests/stats → adminStats
 * GET    /api/v1/admin/payment-requests/{id}  → adminShow
 * POST   /api/v1/admin/payment-requests/{id}/approve  → approve
 * POST   /api/v1/admin/payment-requests/{id}/reject   → reject
 * POST   /api/v1/admin/payment-requests/{id}/re-upload-request → requestReUpload
 *
 * ─── Route Registration ─────────────────────────────────
 * // In routes/api.php:
 * Route::get('subscription-plans', [PaymentRequestController::class, 'indexPlans']);
 * Route::apiResource('payment-requests', PaymentRequestController::class)
 *     ->only(['store', 'show']);
 * Route::get('payment-requests', [PaymentRequestController::class, 'myRequests']);
 * Route::post('payment-requests/{id}/re-upload', [PaymentRequestController::class, 'reUpload']);
 *
 * Route::prefix('admin')->middleware(['auth:sanctum', 'role:admin'])->group(function () {
 *     Route::get('payment-requests', [PaymentRequestController::class, 'adminIndex']);
 *     Route::get('payment-requests/stats', [PaymentRequestController::class, 'adminStats']);
 *     Route::get('payment-requests/{id}', [PaymentRequestController::class, 'adminShow']);
 *     Route::post('payment-requests/{id}/approve', [PaymentRequestController::class, 'approve']);
 *     Route::post('payment-requests/{id}/reject', [PaymentRequestController::class, 'reject']);
 *     Route::post('payment-requests/{id}/re-upload-request', [PaymentRequestController::class, 'requestReUpload']);
 * });
 */
class PaymentRequestController extends Controller
{
    // ================================================================
    // STUDENT-FACING ENDPOINTS
    // ================================================================

    /**
     * GET /api/v1/subscription-plans
     * List all active subscription plans.
     */
    public function indexPlans()
    {
        $plans = SubscriptionPlan::where('is_active', true)->get();
        return response()->json(['success' => true, 'data' => $plans]);
    }

    /**
     * POST /api/v1/payment-requests
     * Student submits a new payment request with receipt.
     *
     * Request body:
     *   subscription_plan_id (required|exists:subscription_plans,id)
     *   payment_method      (required|string|max:50)
     *   transaction_id      (required|string|max:100)
     *   payment_date        (required|date)
     *   receipt             (required|file|image|max:5120)  — 5MB max
     *   student_notes       (nullable|string|max:1000)
     */
    public function store(Request $request)
    {
        $request->validate([
            'subscription_plan_id' => 'required|exists:subscription_plans,id',
            'payment_method'       => 'required|string|max:50',
            'transaction_id'       => 'required|string|max:100',
            'payment_date'         => 'required|date',
            'receipt'              => 'required|file|image|max:5120',
            'student_notes'        => 'nullable|string|max:1000',
        ]);

        $user = $request->user();
        $plan = SubscriptionPlan::findOrFail($request->subscription_plan_id);

        // Check for existing active premium
        if ($user->is_premium && $user->premium_expires_at > now()) {
            return response()->json([
                'success' => false,
                'message' => 'You already have an active premium subscription.',
            ], 422);
        }

        // Check for duplicate transaction ID
        $existing = PaymentRequest::where('transaction_id', $request->transaction_id)
            ->where('status', '!=', 'rejected')
            ->first();
        if ($existing) {
            return response()->json([
                'success' => false,
                'message' => 'This transaction ID has already been used in another request.',
            ], 422);
        }

        // Store receipt
        $receiptPath = $request->file('receipt')->store('receipts', 'public');

        $paymentRequest = PaymentRequest::create([
            'user_id'              => $user->id,
            'subscription_plan_id' => $plan->id,
            'payment_method'       => $request->payment_method,
            'transaction_id'       => $request->transaction_id,
            'receipt_path'         => $receiptPath,
            'amount'               => $plan->price,
            'currency'             => $plan->currency,
            'payment_date'         => $request->payment_date,
            'status'               => 'pending',
            'student_notes'        => $request->student_notes,
        ]);

        // Audit log
        PaymentAuditLog::create([
            'payment_request_id' => $paymentRequest->id,
            'actor_id'           => $user->id,
            'event'              => 'payment_submitted',
            'payload'            => json_encode([
                'plan'           => $plan->name,
                'amount'         => $plan->price,
                'payment_method' => $request->payment_method,
                'transaction_id' => $request->transaction_id,
            ]),
            'ip_address'         => $request->ip(),
        ]);

        // Notify admins
        $admins = User::whereIn('role', ['admin'])->get();
        // Notification::send($admins, new NewPaymentRequest($paymentRequest));

        return response()->json([
            'success' => true,
            'message' => 'Payment request submitted successfully. Pending verification.',
            'data'    => $paymentRequest->load('subscriptionPlan'),
        ], 201);
    }

    /**
     * GET /api/v1/payment-requests
     * Student views their own payment requests.
     */
    public function myRequests(Request $request)
    {
        $requests = PaymentRequest::where('user_id', $request->user()->id)
            ->with('subscriptionPlan')
            ->orderBy('created_at', 'desc')
            ->paginate(15);

        return response()->json(['success' => true, 'data' => $requests]);
    }

    /**
     * GET /api/v1/payment-requests/{id}
     * Student views a specific payment request.
     */
    public function show(Request $request, $id)
    {
        $paymentRequest = PaymentRequest::with('subscriptionPlan')
            ->where('user_id', $request->user()->id)
            ->findOrFail($id);

        return response()->json(['success' => true, 'data' => $paymentRequest]);
    }

    /**
     * POST /api/v1/payment-requests/{id}/re-upload
     * Student re-uploads receipt after admin requested it.
     */
    public function reUpload(Request $request, $id)
    {
        $request->validate([
            'receipt' => 'required|file|image|max:5120',
        ]);

        $paymentRequest = PaymentRequest::where('user_id', $request->user()->id)
            ->where('status', 're_upload_requested')
            ->findOrFail($id);

        // Store old receipt path for audit
        $oldReceipt = $paymentRequest->receipt_path;

        // Store new receipt
        $newReceipt = $request->file('receipt')->store('receipts', 'public');

        $paymentRequest->update([
            'receipt_path'     => $newReceipt,
            'new_receipt_path' => $newReceipt,
            'status'           => 'pending',
            're_uploaded_at'   => now(),
        ]);

        // Audit log
        PaymentAuditLog::create([
            'payment_request_id' => $paymentRequest->id,
            'actor_id'           => $request->user()->id,
            'event'              => 'receipt_re_uploaded',
            'payload'            => json_encode([
                'old_receipt' => $oldReceipt,
                'new_receipt' => $newReceipt,
            ]),
            'ip_address'         => $request->ip(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Receipt re-uploaded successfully. Pending verification.',
            'data'    => $paymentRequest->load('subscriptionPlan'),
        ]);
    }

    // ================================================================
    // ADMIN-FACING ENDPOINTS
    // ================================================================

    /**
     * GET /api/v1/admin/payment-requests
     * Admin lists all payment requests with filters.
     *
     * Query params: status, q (search), per_page, page, sort_by, sort_order
     */
    public function adminIndex(Request $request)
    {
        $query = PaymentRequest::with([
            'user:id,name,email,phone',
            'subscriptionPlan:id,name,price,duration_days',
            'reviewer:id,name',
        ]);

        // Filter by status
        if ($request->filled('status') && $request->status !== 'all') {
            $query->where('status', $request->status);
        }

        // Search by student name, email, or transaction ID
        if ($request->filled('q')) {
            $q = $request->q;
            $query->where(function ($sub) use ($q) {
                $sub->where('transaction_id', 'like', "%{$q}%")
                    ->orWhereHas('user', function ($u) use ($q) {
                        $u->where('name', 'like', "%{$q}%")
                          ->orWhere('email', 'like', "%{$q}%");
                    });
            });
        }

        // Sort
        $sortBy = $request->sort_by ?? 'created_at';
        $sortOrder = $request->sort_order ?? 'desc';
        $allowedSorts = ['created_at', 'amount', 'payment_date', 'status'];
        if (in_array($sortBy, $allowedSorts)) {
            $query->orderBy($sortBy, $sortOrder === 'asc' ? 'asc' : 'desc');
        }

        $perPage = min((int)$request->per_page ?: 15, 50);
        $requests = $query->paginate($perPage);

        return response()->json(['success' => true, 'data' => $requests]);
    }

    /**
     * GET /api/v1/admin/payment-requests/stats
     * Dashboard stats for payment requests.
     */
    public function adminStats()
    {
        $stats = [
            'pending'      => PaymentRequest::where('status', 'pending')->count(),
            'approved_today' => PaymentRequest::where('status', 'approved')
                ->whereDate('reviewed_at', today())->count(),
            'rejected'     => PaymentRequest::where('status', 'rejected')->count(),
            're_upload'    => PaymentRequest::where('status', 're_upload_requested')->count(),
            'approved_total' => PaymentRequest::where('status', 'approved')->count(),
            'premium_activated' => PaymentRequest::where('status', 'premium_activated')->count(),
            'total_revenue' => PaymentRequest::whereIn('status', ['approved', 'premium_activated'])
                ->sum('amount'),
        ];

        return response()->json(['success' => true, 'data' => $stats]);
    }

    /**
     * GET /api/v1/admin/payment-requests/{id}
     * Admin views full payment request details.
     */
    public function adminShow($id)
    {
        $paymentRequest = PaymentRequest::with([
            'user:id,name,email,phone,department_id,university_id,is_premium,premium_expires_at',
            'user.department:id,name',
            'user.university:id,name_en',
            'subscriptionPlan',
            'reviewer:id,name',
            'auditLogs' => function ($q) {
                $q->with('actor:id,name')->orderBy('created_at', 'desc');
            },
        ])->findOrFail($id);

        // Build receipt URL
        $paymentRequest->receipt_url = $paymentRequest->receipt_path
            ? Storage::url($paymentRequest->receipt_path)
            : null;
        $paymentRequest->new_receipt_url = $paymentRequest->new_receipt_path
            ? Storage::url($paymentRequest->new_receipt_path)
            : null;

        return response()->json(['success' => true, 'data' => $paymentRequest]);
    }

    /**
     * POST /api/v1/admin/payment-requests/{id}/approve
     * Admin approves a payment request and activates premium.
     */
    public function approve(Request $request, $id)
    {
        $request->validate([
            'admin_notes' => 'nullable|string|max:1000',
        ]);

        $paymentRequest = PaymentRequest::with('subscriptionPlan')
            ->where('status', 'pending')
            ->findOrFail($id);

        $user = $paymentRequest->user;
        $plan = $paymentRequest->subscriptionPlan;

        DB::transaction(function () use ($paymentRequest, $user, $plan, $request) {
            // Calculate dates
            $startDate = now()->startOfDay();
            $expiryDate = now()->addDays($plan->duration_days)->endOfDay();

            // Create or update subscription record
            $subscription = Subscription::updateOrCreate(
                ['user_id' => $user->id, 'status' => 'active'],
                [
                    'subscription_plan_id' => $plan->id,
                    'start_date'           => $startDate,
                    'end_date'             => $expiryDate,
                    'status'               => 'active',
                    'price'                => $plan->price,
                ]
            );

            // Update user
            $user->update([
                'is_premium'         => true,
                'premium_expires_at' => $expiryDate,
                'subscription_plan_id' => $plan->id,
            ]);

            // Update payment request
            $paymentRequest->update([
                'status'                => 'approved',
                'reviewed_by'           => $request->user()->id,
                'reviewed_at'           => now(),
                'admin_notes'           => $request->admin_notes,
                'subscription_id'       => $subscription->id,
            ]);

            // Audit log
            PaymentAuditLog::create([
                'payment_request_id' => $paymentRequest->id,
                'actor_id'           => $request->user()->id,
                'event'              => 'approved',
                'payload'            => json_encode([
                    'old_status'      => 'pending',
                    'new_status'      => 'approved',
                    'admin_notes'     => $request->admin_notes,
                    'subscription_id' => $subscription->id,
                ]),
                'ip_address'         => $request->ip(),
            ]);
        });

        // Notify student
        // Notification::send($paymentRequest->user, new PaymentApproved($paymentRequest));

        return response()->json([
            'success' => true,
            'message' => 'Payment approved. Premium activated for ' . $plan->duration_days . ' days.',
            'data'    => $paymentRequest->fresh()->load(['subscriptionPlan', 'user']),
        ]);
    }

    /**
     * POST /api/v1/admin/payment-requests/{id}/reject
     * Admin rejects a payment request.
     *
     * Request body:
     *   rejection_reason (required|in:fake_receipt,incorrect_amount,duplicate,payment_not_found,other)
     *   admin_notes      (nullable|string|max:1000)
     */
    public function reject(Request $request, $id)
    {
        $request->validate([
            'rejection_reason' => 'required|string|in:fake_receipt,incorrect_amount,duplicate,payment_not_found,other',
            'admin_notes'      => 'nullable|string|max:1000',
        ]);

        $paymentRequest = PaymentRequest::where('status', 'pending')
            ->findOrFail($id);

        $paymentRequest->update([
            'status'           => 'rejected',
            'reviewed_by'      => $request->user()->id,
            'reviewed_at'      => now(),
            'rejection_reason' => $request->rejection_reason,
            'admin_notes'      => $request->admin_notes,
        ]);

        // Audit log
        PaymentAuditLog::create([
            'payment_request_id' => $paymentRequest->id,
            'actor_id'           => $request->user()->id,
            'event'              => 'rejected',
            'payload'            => json_encode([
                'old_status'       => 'pending',
                'new_status'       => 'rejected',
                'rejection_reason' => $request->rejection_reason,
                'admin_notes'      => $request->admin_notes,
            ]),
            'ip_address'         => $request->ip(),
        ]);

        // Notify student
        // Notification::send($paymentRequest->user, new PaymentRejected($paymentRequest));

        return response()->json([
            'success' => true,
            'message' => 'Payment request rejected.',
            'data'    => $paymentRequest->fresh(),
        ]);
    }

    /**
     * POST /api/v1/admin/payment-requests/{id}/re-upload-request
     * Admin requests the student to re-upload a clearer receipt.
     *
     * Request body:
     *   re_upload_reason (required|string|max:1000)
     */
    public function requestReUpload(Request $request, $id)
    {
        $request->validate([
            're_upload_reason' => 'required|string|max:1000',
        ]);

        $paymentRequest = PaymentRequest::where('status', 'pending')
            ->findOrFail($id);

        $paymentRequest->update([
            'status'           => 're_upload_requested',
            'reviewed_by'      => $request->user()->id,
            'reviewed_at'      => now(),
            're_upload_reason' => $request->re_upload_reason,
        ]);

        // Audit log
        PaymentAuditLog::create([
            'payment_request_id' => $paymentRequest->id,
            'actor_id'           => $request->user()->id,
            'event'              => 're_upload_requested',
            'payload'            => json_encode([
                'old_status'       => 'pending',
                'new_status'       => 're_upload_requested',
                're_upload_reason' => $request->re_upload_reason,
            ]),
            'ip_address'         => $request->ip(),
        ]);

        // Notify student
        // Notification::send($paymentRequest->user, new ReUploadRequested($paymentRequest));

        return response()->json([
            'success' => true,
            'message' => 'Student notified to re-upload receipt.',
            'data'    => $paymentRequest->fresh(),
        ]);
    }
}
