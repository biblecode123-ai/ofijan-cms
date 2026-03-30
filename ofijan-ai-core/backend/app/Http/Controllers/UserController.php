<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class UserController extends Controller
{
    /**
     * Generate Telegram authentication code
     */
    public function generateTelegramCode(Request $request)
    {
        $user = Auth::user();
        
        if (!$user) {
            return response()->json(['error' => 'Unauthorized'], 401);
        }

        // Generate 5-digit code
        $code = TelegramController::generateAuthCode();
        
        // Save code to user
        $user->telegram_code = $code;
        $user->save();

        return response()->json([
            'success' => true,
            'code' => $code,
            'message' => 'Code generated successfully. Send this to your Telegram bot: /start ' . $code
        ]);
    }
}
