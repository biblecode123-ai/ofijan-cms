<?php

/**
 * =============================================================================
 *  must_change_password — Laravel backend deployment snippets
 * =============================================================================
 *
 * Matches the frontend contract exactly (this repo):
 *
 *   1. POST /admin/users (userApi.create) — payload includes
 *      `must_change_password: bool` (users/create page sends
 *      `role !== "admin"`; promoters/create sends `true`).
 *   2. POST /login (authApi.login) — response must be
 *      `{ success, message, data: { user: { ..., must_change_password }, token } }`
 *      so the login page can redirect to /change-password on first login.
 *   3. PUT /users/{id}/change-password (userApi.changePassword) — body
 *      `{ current_password, password, password_confirmation }`, response
 *      `{ success, message, data: user }` with the flag cleared.
 *
 * SAFETY: this file lints clean with `php -l`. IMPORTANT: it is a series of
 * block comments with paste-ready PHP inside. Never write the two-character
 * sequence CLOSE-SLASH-STAR inside those blocks, and run `php -l` after
 * pasting into real controllers. If you prefer, keep this as a markdown doc
 * instead; the code itself is identical.
 *
 * Deployment order:
 *   a. Run the migration (docs/migrations/2026_07_31_000006_...).
 *   b. Add `must_change_password` to User $fillable + $casts.
 *   c. Paste the snippets below into their controllers.
 *   d. Register the routes (order matters — see snippet F).
 *
 * FRONTEND NOTE (no change needed here): src/lib/api.ts types `User.role` as
 * "student" | "encoder" | "admin" | "teacher" (no "promoter"). userPayload
 * below returns the role as-is, so a promoter login is a loose type on the
 * frontend — harmless at runtime.
 *
 * SHARED-HELPER NOTE: `userPayload()` is shown once in section C but is called
 * from UserController@store (B) and UserController@changePassword (D) too.
 * Add it to EVERY controller that calls it, or extract it to a shared trait /
 * base controller / UserResource — otherwise pasted code throws
 * "Call to undefined method".
 */

// -----------------------------------------------------------------------------
//  A. Model — app/Models/User.php
// -----------------------------------------------------------------------------

/*
protected $fillable = [
    'name',
    'email',
    'password',
    'role',
    'is_active',
    'must_change_password',   // <-- ADD
    // ...existing fields
];

protected $casts = [
    'is_active'           => 'boolean',
    'must_change_password'=> 'boolean',   // <-- ADD
    // ...existing casts
];
*/


// -----------------------------------------------------------------------------
//  B. Admin creation — UserController@store  (POST /admin/users)
// -----------------------------------------------------------------------------
//  The frontend userApi.create() posts to /admin/users (falling back to
//  /users) with the role field and must_change_password. Persist the flag
//  so the first login of encoder/teacher/promoter accounts forces a reset.
//
//  CHECKLIST: if the account is a promoter, ALSO provision the `promoters`
//  row + wallet here (see docs/PromoterDashboardController.php and its
//  deploy guide). Without it the promoter dashboard renders empty and shows
//  no referral code, even though login/enforcement work.

/*
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

public function store(Request $request): JsonResponse
{
    $validated = Validator::make($request->all(), [
        'name'                => ['required', 'string', 'max:255'],
        'email'               => ['required', 'email', 'max:255', 'unique:users,email'],
        'password'            => ['required', 'string', 'min:8', 'confirmed'],
        'role'                => ['required', 'string', 'in:admin,teacher,encoder,promoter,student'],
        'is_active'           => ['sometimes', 'boolean'],
        'must_change_password'=> ['sometimes', 'boolean'],   // <-- accept the flag
    ])->validated();

    $user = User::create([
        'name'                => $validated['name'],
        'email'               => $validated['email'],
        'password'            => Hash::make($validated['password']),
        'role'                => $validated['role'],
        'is_active'           => $validated['is_active'] ?? true,
        // Persist the flag (default false; true forces a reset on first login).
        'must_change_password'=> (bool) ($validated['must_change_password'] ?? false),
    ]);

    // If the account is a promoter, also provision the promoters row +
    // wallet here (see docs/PromoterDashboardController.php).

    return response()->json([
        'success' => true,
        'message' => 'User created successfully',
        'data'    => $this->userPayload($user),
    ], 201);
}
*/


// -----------------------------------------------------------------------------
//  C. Login — AuthController@login  (POST /login)
// -----------------------------------------------------------------------------
//  The frontend login page reads data.data.user.must_change_password and
//  hard-redirects to /change-password on true (first login). The flag MUST
//  be present in the login response user payload.

/*
use Illuminate\Support\Facades\Auth;

public function login(Request $request): JsonResponse
{
    $credentials = $request->validate([
        'email'    => ['required', 'email'],
        'password' => ['required', 'string'],
    ]);

    if (! Auth::attempt($credentials)) {
        return response()->json([
            'success' => false,
            'message' => 'Invalid credentials',
        ], 401);
    }

    $user  = $request->user();
    $token = $user->createToken('auth_token')->plainTextToken;

    return response()->json([
        'success' => true,
        'message' => 'Login successful',
        'data'    => [
            'user'  => $this->userPayload($user),   // <-- must include must_change_password
            'token' => $token,
        ],
    ]);
}

// Shared user payload — use EVERYWHERE the user is serialised (login,
// /user/me, admin create/update responses) so the flag is consistent.
protected function userPayload(User $user): array
{
    return [
        'id'                  => (string) $user->id,
        'name'                => $user->name,
        'email'               => $user->email,
        'role'                => $user->role,
        'is_active'           => (bool) $user->is_active,
        'is_premium'          => (bool) ($user->is_premium ?? false),
        'must_change_password'=> (bool) $user->must_change_password,   // <-- always sent
        'email_verified_at'   => $user->email_verified_at,
        'created_at'          => optional($user->created_at)->toISOString(),
        'updated_at'          => optional($user->updated_at)->toISOString(),
    ];
}
*/


// -----------------------------------------------------------------------------
//  D. Change password — UserController@changePassword
//     (PUT /users/{id}/change-password)
// -----------------------------------------------------------------------------
//  The change-password page sends current_password + new password, then clears
//  the flag locally. The backend MUST also clear it so the next /user or login
//  response doesn't re-raise it (which would re-trigger the forced reset).
//  Returns the updated user so fetchApi unwraps data.data.
//
//  NOTE: 422 (NOT 401) on a wrong current password. A 401 would trip the
//  frontend's global auth:token-expired handler and log the user out mid-flow;
//  fetchApi surfaces the 422 body's message in the toast instead.

/*
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

public function changePassword(Request $request, $id): JsonResponse
{
    $user = User::findOrFail($id);

    // Optional: restrict to self (or allow staff/admin to reset others).
    // if ((int) $request->user()->id !== (int) $user->id && ! $request->user()->isAdmin()) {
    //     return response()->json(['success' => false, 'message' => 'Forbidden'], 403);
    // }

    $validated = Validator::make($request->all(), [
        'current_password'      => ['required', 'string'],
        'password'              => ['required', 'string', 'min:8', 'confirmed'],
        'password_confirmation' => ['required', 'string'],
    ])->validated();

    // Verify the current password (the frontend always sends it).
    if (! Hash::check($validated['current_password'], $user->password)) {
        return response()->json([
            'success' => false,
            'message' => 'The current password is incorrect',
        ], 422);
    }

    $user->password = Hash::make($validated['password']);
    $user->must_change_password = false;   // <-- CLEAR the flag (persisted)
    $user->save();

    return response()->json([
        'success' => true,
        'message' => 'Password changed successfully',
        'data'    => $this->userPayload($user->fresh()),
    ]);
}
*/


// -----------------------------------------------------------------------------
//  E. Current user — AuthController@me  (GET /user)
// -----------------------------------------------------------------------------
//  The dashboard warning banner (MustChangePasswordBanner) reads the flag from
//  the auth store, which is hydrated from login AND localStorage. If any flow
//  re-fetches /user, this endpoint must return the flag too — a stale true here
//  is exactly the scenario the banner was built for.

/*
public function me(Request $request): JsonResponse
{
    return response()->json([
        'success' => true,
        'message' => 'Success',
        'data'    => $this->userPayload($request->user()),
    ]);
}
*/


// -----------------------------------------------------------------------------
//  F. Routes — routes/api.php
// -----------------------------------------------------------------------------
//  ORDER MATTERS: register PUT /users/{id}/change-password BEFORE the generic
//  PUT /users/{id} (used by userApi.update). Laravel's default {id} param
//  won't match slashes, so it is safe today, but explicit ordering removes
//  ambiguity if route-model binding or param regex ever changes.

/*
Route::post('/admin/users', [UserController::class, 'store'])->middleware('auth:sanctum');
Route::put('/users/{id}/change-password', [UserController::class, 'changePassword'])->middleware('auth:sanctum');
Route::put('/users/{id}', [UserController::class, 'update'])->middleware('auth:sanctum'); // generic update AFTER the above

// Auth group:
Route::post('/login', [AuthController::class, 'login']);
Route::get('/user', [AuthController::class, 'me'])->middleware('auth:sanctum');

// NOTE: the frontend userApi.create() tries POST /admin/users first, then falls
// back to POST /users if that fails (e.g. 405). If a POST /users route exists
// (e.g. Route::resource('users')), point it at the SAME flag-aware store() or
// the fallback path would create accounts without persisting must_change_password.
*/


// -----------------------------------------------------------------------------
//  G. Optional — Admin re-arming the flag (PUT /users/{id} → UserController@update)
// -----------------------------------------------------------------------------
//  Only needed if you want admins to force a reset on an EXISTING account.
//  NOTE the frontend trade-off: once an account has completed a password
//  change in a browser (per-user `pwd_changed_<id>` marker), a re-armed flag
//  renders the dashboard warning banner instead of a hard redirect — that is
//  the intended design from the banner feature.

/*
// Inside update(): accept and persist the flag like store() does.
$validated = Validator::make($request->all(), [
    // ...existing fields
    'must_change_password'=> ['sometimes', 'boolean'],
])->validated();

$user->must_change_password = (bool) ($validated['must_change_password'] ?? $user->must_change_password);
$user->save();
*/
