<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Room;
use Carbon\CarbonInterface;

/**
 * Kontrak konstanta dan aturan bisnis inti RuangKita (K10).
 * Implementasi penuh validasi booking, anti-overlap, dan pembatalan
 * dilanjutkan pada branch fitur oleh Backend Engineer & diuji oleh QA Engineer.
 */
class BookingRuleService
{
    public const OPEN_HOUR = 8;
    public const CLOSE_HOUR = 21;
    public const MIN_DURATION_HOURS = 1;
    public const MAX_DURATION_HOURS = 8;
    public const LATE_CANCEL_THRESHOLD_MINUTES = 120;
    public const LATE_CANCEL_FEE_RATE = 0.5;

    /**
     * Memeriksa apakah jumlah peserta tidak melebihi kapasitas ruang.
     */
    public function isWithinCapacity(Room $room, int $participantsCount): bool
    {
        return $participantsCount >= 1 && $participantsCount <= $room->capacity;
    }

    /**
     * Memeriksa apakah rentang jam berada dalam jam operasional 08.00-21.00
     * serta memiliki durasi 1 sampai 8 jam.
     */
    public function isValidOperatingSlot(int $startHour, int $endHour): bool
    {
        $duration = $endHour - $startHour;

        return $startHour >= self::OPEN_HOUR
            && $endHour <= self::CLOSE_HOUR
            && $duration >= self::MIN_DURATION_HOURS
            && $duration <= self::MAX_DURATION_HOURS;
    }

    /**
     * Memeriksa apakah ada booking aktif pada ruang dan tanggal yang sama
     * yang tumpang tindih (termasuk irisan sebagian).
     */
    public function hasOverlap(
        int $roomId,
        string $bookingDate,
        string $startTime,
        string $endTime,
        ?int $ignoreBookingId = null
    ): bool {
        return Booking::query()
            ->where('room_id', $roomId)
            ->whereDate('booking_date', $bookingDate)
            ->where('status', Booking::STATUS_CONFIRMED)
            ->when($ignoreBookingId !== null, fn ($q) => $q->where('id', '!=', $ignoreBookingId))
            ->where('start_time', '<', $endTime)
            ->where('end_time', '>', $startTime)
            ->exists();
    }

    /**
     * Menghitung denda pembatalan: 50% jika dibatalkan kurang dari 2 jam
     * sebelum waktu mulai booking, selain itu 0.
     */
    public function calculateCancellationFee(Booking $booking, CarbonInterface $cancelledAt): int
    {
        $startDateTime = $booking->booking_date
            ->copy()
            ->setTimeFromTimeString($booking->start_time);

        $minutesUntilStart = $cancelledAt->diffInMinutes($startDateTime, false);

        if ($minutesUntilStart < self::LATE_CANCEL_THRESHOLD_MINUTES) {
            return (int) round($booking->total_price * self::LATE_CANCEL_FEE_RATE);
        }

        return 0;
    }
}
