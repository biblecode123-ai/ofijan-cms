<?php

/**
 * CORS Configuration for Ofijan Laravel Backend
 *
 * Allows the Vercel-hosted frontend at https://ofijan-cms.vercel.app
 * to make cross-origin requests to the API.
 *
 * This file should be placed in your Laravel project at config/cors.php
 * and works with Laravel's built-in HandleCors middleware (framework >= 7.x)
 * or the fruitcake/laravel-cors package (Laravel 6.x / 7.x).
 *
 * After adding this file, verify that the \Fruitcake\Cors\HandleCors middleware
 * (or \Illuminate\Http\Middleware\HandleCors in Laravel 9+) is listed in
 * app/Http/Kernel.php in the $middleware (global) array.
 */

return [

    /*
     |--------------------------------------------------------------------------
     | CORS paths
     |--------------------------------------------------------------------------
     |
     | The paths that should be subject to CORS configuration.
     | Use 'api/*' to cover all API routes.
     |
     */
    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    /*
     |--------------------------------------------------------------------------
     | Allowed origins
     |--------------------------------------------------------------------------
     |
     | The origins that are allowed to make cross-origin requests.
     |
     */
    'allowed_origins' => [
        env('FRONTEND_URL', 'https://ofijan-cms.vercel.app'),
        // Add local development origins when needed:
        // 'http://localhost:3000',
        // 'http://127.0.0.1:3000',
    ],

    /*
     |--------------------------------------------------------------------------
     | Allowed origin patterns (Laravel 9+)
     |--------------------------------------------------------------------------
     |
     | Regex patterns for dynamic origin matching.
     | Useful for preview deployments (e.g. *.vercel.app).
     |
     | SECURITY NOTE: Anyone who can create a Vercel deployment under your
     | team/project can make credentialed requests from matching origins.
     | This is an accepted trade-off for preview environments. Restrict
     | the pattern to your project's prefix when possible.
     |
     */
    'allowed_origins_patterns' => [
        // Vercel preview deployments (branch-based previews)
        '#^https://ofijan-cms-.*\\.vercel\\.app$#',
    ],

    /*
     |--------------------------------------------------------------------------
     | Allowed headers
     |--------------------------------------------------------------------------
     |
     | The headers that are allowed in CORS requests.
     | The frontend sends: Content-Type, Accept, X-Requested-With, Authorization
     |
     */
    'allowed_headers' => [
        'Content-Type',
        'Accept',
        'X-Requested-With',
        'Authorization',
        'X-Auth-Token',
        'X-XSRF-TOKEN',
    ],

    /*
     |--------------------------------------------------------------------------
     | Exposed headers
     |--------------------------------------------------------------------------
     |
     | The headers that the browser is allowed to expose to the frontend.
     |
     */
    'exposed_headers' => [
        'Cache-Control',
        'Content-Language',
        'Content-Type',
        'Expires',
        'Last-Modified',
        'Pragma',
        'Set-Cookie',
    ],

    /*
     |--------------------------------------------------------------------------
     | Allowed methods
     |--------------------------------------------------------------------------
     |
     | The HTTP methods that are allowed in CORS requests.
     |
     */
    'allowed_methods' => [
        'GET',
        'POST',
        'PUT',
        'PATCH',
        'DELETE',
        'OPTIONS',
    ],

    /*
     |--------------------------------------------------------------------------
     | Max age
     |--------------------------------------------------------------------------
     |
     | The number of seconds the browser should cache the preflight response.
     | 86_400 seconds = 24 hours. Reduces OPTIONS requests significantly.
     |
     */
    'max_age' => 86_400,

    /*
     |--------------------------------------------------------------------------
     | Supports credentials
     |--------------------------------------------------------------------------
     |
     | Whether the request can include user credentials (cookies, authorization
     | headers). Must be true if you use Sanctum (SPA) authentication with
     | cookie-based sessions OR Bearer tokens from a different origin.
     |
     */
    'supports_credentials' => true,

];
