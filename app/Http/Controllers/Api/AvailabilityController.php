<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Room;
use App\Services\BookingRuleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AvailabilityController extends Controller
{
    public function __construct(private readonly BookingRuleService $rules) {}

    public function show(Request $request, Room $room): JsonResponse
    {
        $validated = $request->validate([
            'date' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $date = $validated['date'] ?? now()->toDateString();

        $bookings = Booking::query()
            ->where('room_id', $room->id)
            ->whereDate('booking_date', $date)
            ->where('status', Booking::STATUS_CONFIRMED)
            ->orderBy('start_time')
            ->get();

        $slots = [];
        for ($hour = BookingRuleService::OPEN_HOUR; $hour < BookingRuleService::CLOSE_HOUR; $hour++) {
            $slotStart = sprintf('%02d:00:00', $hour);
            $slotEnd = sprintf('%02d:00:00', $hour + 1);

            $occupying = $bookings->first(function (Booking $booking) use ($slotStart, $slotEnd) {
                return $booking->start_time < $slotEnd && $booking->end_time > $slotStart;
            });

            $slots[] = [
                'start_time' => sprintf('%02d:00', $hour),
                'end_time' => sprintf('%02d:00', $hour + 1),
                'available' => $occupying === null && $room->is_active,
                'booking' => $occupying ? [
                    'id' => $occupying->id,
                    'booking_code' => $occupying->booking_code,
                    'booker_name' => $occupying->booker_name,
                    'start_time' => substr($occupying->start_time, 0, 5),
                    'end_time' => substr($occupying->end_time, 0, 5),
                    'participants_count' => $occupying->participants_count,
                ] : null,
            ];
        }

        $availableHours = count(array_filter($slots, fn (array $slot) => $slot['available']));

        return response()->json([
            'room' => $room,
            'date' => $date,
            'operating_hours' => [
                'open' => sprintf('%02d:00', BookingRuleService::OPEN_HOUR),
                'close' => sprintf('%02d:00', BookingRuleService::CLOSE_HOUR),
                'min_duration_hours' => BookingRuleService::MIN_DURATION_HOURS,
                'max_duration_hours' => BookingRuleService::MAX_DURATION_HOURS,
            ],
            'summary' => [
                'total_slots' => count($slots),
                'available_slots' => $availableHours,
                'booked_slots' => count($slots) - $availableHours,
            ],
            'slots' => $slots,
            'bookings' => $bookings,
        ], 200);
    }
}
