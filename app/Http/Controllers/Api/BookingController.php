<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Services\BookingRuleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BookingController extends Controller
{
    public function __construct(private readonly BookingRuleService $rules) {}

    public function index(Request $request): JsonResponse
    {
        $query = Booking::query()
            ->with('room')
            ->orderByDesc('booking_date')
            ->orderBy('start_time');

        if ($date = $request->query('date')) {
            $query->whereDate('booking_date', $date);
        }

        if ($roomId = $request->query('room_id')) {
            $query->where('room_id', $roomId);
        }

        if ($status = $request->query('status')) {
            if (in_array($status, [Booking::STATUS_CONFIRMED, Booking::STATUS_CANCELLED], true)) {
                $query->where('status', $status);
            }
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('booking_code', 'like', "%{$search}%")
                    ->orWhere('booker_name', 'like', "%{$search}%")
                    ->orWhere('booker_email', 'like', "%{$search}%")
                    ->orWhereHas('room', fn ($rq) => $rq->where('name', 'like', "%{$search}%"));
            });
        }

        return response()->json([
            'data' => $query->get(),
        ], 200);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'room_id' => ['required', 'integer', 'exists:rooms,id'],
            'booker_name' => ['required', 'string', 'max:120'],
            'booker_email' => ['required', 'email', 'max:150'],
            'booking_date' => ['required', 'date_format:Y-m-d'],
            'start_time' => ['required', 'regex:/^\d{2}:\d{2}(:\d{2})?$/'],
            'end_time' => ['required', 'regex:/^\d{2}:\d{2}(:\d{2})?$/'],
            'participants_count' => ['required', 'integer', 'min:1'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $booking = $this->rules->createConfirmedBooking($validated, $request->user()?->id);

        return response()->json([
            'message' => 'Booking ruang berhasil dikonfirmasi.',
            'data' => $booking->load('room'),
        ], 201);
    }

    public function cancel(Booking $booking): JsonResponse
    {
        $result = $this->rules->cancelConfirmedBooking($booking);

        $fee = $result['fee'];
        $message = $fee > 0
            ? 'Booking dibatalkan kurang dari 2 jam sebelum mulai. Denda 50% (Rp '.number_format($fee, 0, ',', '.').') diterapkan.'
            : 'Booking berhasil dibatalkan tanpa denda.';

        return response()->json([
            'message' => $message,
            'fee_applied' => $fee > 0,
            'cancellation_fee' => $fee,
            'data' => $result['booking'],
        ], 200);
    }
}
