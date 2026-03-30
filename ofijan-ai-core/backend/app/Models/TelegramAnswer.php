<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TelegramAnswer extends Model
{
    use HasFactory;

    protected $table = 'telegram_answers_tak';

    protected $fillable = [
        'telegram_id',
        'question_id',
        'answer'
    ];

    protected $casts = [
        'telegram_id' => 'integer',
        'question_id' => 'integer',
        'created_at' => 'datetime',
        'updated_at' => 'datetime'
    ];

    /**
     * Get the user who owns this answer
     */
    public function user()
    {
        return $this->belongsTo(User::class, 'telegram_id', 'telegram_id');
    }

    /**
     * Get the question for this answer
     */
    public function question()
    {
        return $this->belongsTo(Question::class, 'question_id', 'id');
    }
}
