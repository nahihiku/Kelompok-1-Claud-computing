<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Room;
use App\Services\BookingRuleService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;

class DashboardController extends Controller
{
    public function index(): JsonResponse
    {
        $today = now()->toDateString();
        $nowTime = now()->format('H:i:s');

        $rooms = Room::query()
            ->withCount([
                'bookings as confirmed_bookings_count' => fn ($q) => $q->where('status', Booking::STATUS_CONFIRMED),
            ])
            ->orderBy('code')
            ->get();

        $activeRoomsCount = $rooms->where('is_active', true)->count();
        $confirmedCount = Booking::where('status', Booking::STATUS_CONFIRMED)->count();
        $cancelledCount = Booking::where('status', Booking::STATUS_CANCELLED)->count();
        $todayCount = Booking::where('status', Booking::STATUS_CONFIRMED)
            ->whereDate('booking_date', $today)
            ->count();

        $confirmedRevenue = (int) Booking::where('status', Booking::STATUS_CONFIRMED)->sum('total_price');
        $cancellationFees = (int) Booking::where('status', Booking::STATUS_CANCELLED)->sum('cancellation_fee');
        $totalRevenue = $confirmedRevenue + $cancellationFees;

        // Analitik pemakaian mingguan (7 hari dimulai dari hari Minggu minggu berjalan)
        $weekStart = Carbon::now()->startOfWeek(Carbon::SUNDAY);
        $maxDailyHours = max(1, $activeRoomsCount * (BookingRuleService::CLOSE_HOUR - BookingRuleService::OPEN_HOUR));
        $dayShortLabels = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
        $dayFullLabels = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

        $weeklyAnalytics = [];
        for ($i = 0; $i < 7; $i++) {
            $day = $weekStart->copy()->addDays($i);
            $dayIso = $day->toDateString();
            $bookedHours = (int) Booking::where('status', Booking::STATUS_CONFIRMED)
                ->whereDate('booking_date', $dayIso)
                ->sum('duration_hours');
            $bookedCount = Booking::where('status', Booking::STATUS_CONFIRMED)
                ->whereDate('booking_date', $dayIso)
                ->count();
            $pct = (int) min(100, round(($bookedHours / $maxDailyHours) * 100));

            $weeklyAnalytics[] = [
                'date' => $dayIso,
                'short' => $dayShortLabels[$i],
                'full' => $dayFullLabels[$i],
                'booked_hours' => $bookedHours,
                'bookings_count' => $bookedCount,
                'occupancy_pct' => $pct,
                'is_today' => $dayIso === $today,
                'is_future' => $dayIso > $today,
            ];
        }

        $nextBooking = Booking::query()
            ->with('room')
            ->where('status', Booking::STATUS_CONFIRMED)
            ->where(function ($q) use ($today, $nowTime) {
                $q->whereDate('booking_date', '>', $today)
                    ->orWhere(function ($todayQ) use ($today, $nowTime) {
                        $todayQ->whereDate('booking_date', $today)
                            ->where('end_time', '>', $nowTime);
                    });
            })
            ->orderBy('booking_date')
            ->orderBy('start_time')
            ->first();

        $recentBookings = Booking::query()
            ->with('room')
            ->orderByDesc('created_at')
            ->limit(6)
            ->get();

        $totalBookings = $confirmedCount + $cancelledCount;
        $confirmedPct = $totalBookings > 0 ? (int) round(($confirmedCount / $totalBookings) * 100) : 100;

        return response()->json([
            'app_version' => config('app.version', 'dev'),
            'stats' => [
                'total_rooms' => $rooms->count(),
                'active_rooms' => $activeRoomsCount,
                'confirmed_bookings' => $confirmedCount,
                'cancelled_bookings' => $cancelledCount,
                'today_bookings' => $todayCount,
                'total_revenue' => $totalRevenue,
                'confirmed_revenue' => $confirmedRevenue,
                'cancellation_fees' => $cancellationFees,
                'confirmed_pct' => $confirmedPct,
            ],
            'weekly_analytics' => $weeklyAnalytics,
            'next_booking' => $nextBooking,
            'recent_bookings' => $recentBookings,
            'rooms' => $rooms,
            'rules' => [
                'open_hour' => BookingRuleService::OPEN_HOUR,
                'close_hour' => BookingRuleService::CLOSE_HOUR,
                'min_duration_hours' => BookingRuleService::MIN_DURATION_HOURS,
                'max_duration_hours' => BookingRuleService::MAX_DURATION_HOURS,
                'late_cancel_hours' => BookingRuleService::LATE_CANCEL_THRESHOLD_MINUTES / 60,
                'late_cancel_fee_percent' => (int) (BookingRuleService::LATE_CANCEL_FEE_RATE * 100),
            ],
        ], 200);
    }
}
