<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Models\Blog;
use App\Http\Controllers\TelegramController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class BlogController extends Controller
{
    /**
     * Store a new blog post
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'content' => 'required|string',
            'category_id' => 'required|integer|exists:categories,id',
            'featured_image' => 'nullable|string',
            'status' => 'required|in:draft,published'
        ]);

        $blog = Blog::create([
            'title' => $validated['title'],
            'content' => $validated['content'],
            'category_id' => $validated['category_id'],
            'featured_image' => $validated['featured_image'],
            'status' => $validated['status'],
            'user_id' => Auth::id(),
            'slug' => $this->generateSlug($validated['title'])
        ]);

        // Auto-distribute to Telegram if published
        if ($validated['status'] === 'published') {
            $telegramController = new TelegramController();
            $telegramController->distributeBlog($blog->id);
        }

        return response()->json([
            'success' => true,
            'message' => 'Blog created successfully',
            'data' => $blog
        ], 201);
    }

    /**
     * Generate URL-friendly slug
     */
    private function generateSlug($title)
    {
        $slug = strtolower($title);
        $slug = preg_replace('/[^a-z0-9\s]/', '', $slug);
        $slug = preg_replace('/\s+/', '-', $slug);
        return $slug . '-' . time();
    }
}
