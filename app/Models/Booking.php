<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Booking extends Model
{
    use HasFactory;

    public const STATUS_CONFIRMED = 'confirmed';
    public const STATUS_CANCELLED = 'cancelled';

    protected $fillable = [
        'booking_code',
        'user_id',
        'room_id',
        'booker_name',
        'booker_email',
        'booking_date',
        'start_time',
        'end_time',
        'duration_hours',
        'participants_count',
        'total_price',
        'status',
        'cancelled_at',
        'cancellation_fee',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'booking_date' => 'date:Y-m-d',
            'duration_hours' => 'integer',
            'participants_count' => 'integer',
            'total_price' => 'integer',
            'cancelled_at' => 'datetime',
            'cancellation_fee' => 'integer',
        ];
    }

    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
