<?php

namespace App\Http\Controllers\Portal;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\User;
use App\Services\BookingRuleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UserBookingController extends Controller
{
    public function __construct(private readonly BookingRuleService $rules) {}

    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $bookings = Booking::query()
            ->with('room')
            ->where(function ($q) use ($user) {
                $q->where('user_id', $user->id)
                    ->orWhere('booker_email', $user->email);
            })
            ->orderByDesc('booking_date')
            ->orderBy('start_time')
            ->get();

        return response()->json([
            'data' => $bookings,
        ], 200);
    }

    public function store(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'room_id' => ['required', 'integer', 'exists:rooms,id'],
            'booker_name' => ['nullable', 'string', 'max:120'],
            'booking_date' => ['required', 'date_format:Y-m-d'],
            'start_time' => ['required', 'regex:/^\d{2}:\d{2}(:\d{2})?$/'],
            'end_time' => ['required', 'regex:/^\d{2}:\d{2}(:\d{2})?$/'],
            'participants_count' => ['required', 'integer', 'min:1'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $validated['booker_name'] = trim((string) ($validated['booker_name'] ?? '')) ?: $user->name;
        $validated['booker_email'] = $user->email;

        $booking = $this->rules->createConfirmedBooking($validated, $user->id);

        return response()->json([
            'message' => 'Booking Anda berhasil dikonfirmasi.',
            'data' => $booking->load('room'),
        ], 201);
    }

    public function cancel(Request $request, Booking $booking): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $isOwner = $booking->user_id === $user->id
            || strcasecmp($booking->booker_email, $user->email) === 0;

        if (! $isOwner && ! $user->isAdmin()) {
            return response()->json([
                'message' => 'Anda tidak berhak membatalkan booking milik pengguna lain.',
            ], 403);
        }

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
