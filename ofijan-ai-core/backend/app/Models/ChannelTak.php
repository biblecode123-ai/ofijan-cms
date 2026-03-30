<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ChannelTak extends Model
{
    use HasFactory;

    protected $table = 'channels_tak';

    protected $fillable = [
        'name',
        'channel_id',
        'description',
        'category_id',
        'is_active'
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'created_at' => 'datetime',
        'updated_at' => 'datetime'
    ];

    /**
     * Get blogs for this channel
     */
    public function blogs()
    {
        return $this->hasMany(Blog::class, 'category_id', 'id');
    }
}
