<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CalendarController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'month' => ['nullable', 'regex:/^\d{4}-\d{2}$/'],
            'room_id' => ['nullable', 'integer', 'exists:rooms,id'],
            'include_cancelled' => ['nullable', 'boolean'],
        ]);

        $monthStr = $validated['month'] ?? now()->format('Y-m');
        $startOfMonth = Carbon::createFromFormat('Y-m-d', $monthStr.'-01')->startOfMonth();
        $endOfMonth = $startOfMonth->copy()->endOfMonth();

        $query = Booking::query()
            ->with('room')
            ->whereDate('booking_date', '>=', $startOfMonth->toDateString())
            ->whereDate('booking_date', '<=', $endOfMonth->toDateString())
            ->orderBy('booking_date')
            ->orderBy('start_time');

        if (! $request->boolean('include_cancelled')) {
            $query->where('status', Booking::STATUS_CONFIRMED);
        }

        if (! empty($validated['room_id'])) {
            $query->where('room_id', $validated['room_id']);
        }

        $bookings = $query->get();

        $byDate = [];
        foreach ($bookings as $booking) {
            $dateKey = $booking->booking_date->toDateString();
            $byDate[$dateKey][] = $booking;
        }

        return response()->json([
            'month' => $monthStr,
            'start_date' => $startOfMonth->toDateString(),
            'end_date' => $endOfMonth->toDateString(),
            'total_bookings' => $bookings->count(),
            'bookings' => $bookings,
            'by_date' => $byDate,
        ], 200);
    }
}
