<?php

use App\Http\Controllers\TelegramController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Telegram Bot Routes
|--------------------------------------------------------------------------
|
| Routes for Telegram webhook and API
|
*/

// Telegram webhook route (must be publicly accessible)
Route::post('/telegram/webhook', [TelegramController::class, 'handleWebhook'])
    ->name('telegram.webhook')
    ->withoutMiddleware(['web', 'auth']); // No CSRF or auth for webhook

// Telegram authentication routes
Route::middleware(['auth'])->group(function () {
    
    // Generate and return auth code for user
    Route::post('/telegram/connect', [TelegramController::class, 'generateAuthCode'])
        ->name('telegram.connect');
        
    // Distribute blog to Telegram
    Route::post('/telegram/distribute/{blog}', [TelegramController::class, 'distributeBlog'])
        ->name('telegram.distribute');

    // Department test connection (returns status only; Vue toasts from it)
    Route::post('/telegram/departments/{department}/test', [TelegramController::class, 'testConnection'])
        ->name('telegram.department.test');
});
