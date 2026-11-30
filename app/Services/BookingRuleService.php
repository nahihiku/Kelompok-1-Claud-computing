<?php

namespace App\Services;

use App\Models\Booking;
use App\Models\Room;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Layanan aturan bisnis inti RuangKita (Studi Kasus K10).
 * Seluruh aturan bisnis divalidasi di server dan teruji otomatis.
 */
class BookingRuleService
{
    public const OPEN_HOUR = 8;
    public const CLOSE_HOUR = 21;
    public const OPEN_MINUTES = 8 * 60;   // 08:00
    public const CLOSE_MINUTES = 21 * 60; // 21:00
    public const MIN_DURATION_HOURS = 1;
    public const MAX_DURATION_HOURS = 8;
    public const MIN_DURATION_MINUTES = 60;
    public const MAX_DURATION_MINUTES = 8 * 60;
    public const LATE_CANCEL_THRESHOLD_MINUTES = 120;
    public const LATE_CANCEL_FEE_RATE = 0.5;

    /**
     * Memeriksa apakah jumlah peserta berada pada rentang 1..kapasitas ruang.
     */
    public function isWithinCapacity(Room $room, int $participantsCount): bool
    {
        return $participantsCount >= 1 && $participantsCount <= $room->capacity;
    }

    /**
     * Memeriksa rentang jam bulat dalam jam operasional 08.00-21.00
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
     * Mengubah string waktu HH:MM atau HH:MM:SS menjadi menit sejak 00:00.
     */
    public function parseTimeToMinutes(string $time): ?int
    {
        if (! preg_match('/^(\d{2}):(\d{2})(?::(\d{2}))?$/', trim($time), $matches)) {
            return null;
        }

        $hour = (int) $matches[1];
        $minute = (int) $matches[2];
        $second = isset($matches[3]) ? (int) $matches[3] : 0;

        if ($hour > 23 || $minute > 59 || $second > 59) {
            return null;
        }

        return ($hour * 60) + $minute;
    }

    /**
     * Menormalisasi format waktu menjadi HH:MM:00.
     */
    public function normalizeTime(string $time): string
    {
        $minutes = $this->parseTimeToMinutes($time);
        if ($minutes === null) {
            return $time;
        }

        $hour = intdiv($minutes, 60);
        $minute = $minutes % 60;

        return sprintf('%02d:%02d:00', $hour, $minute);
    }

    /**
     * Memeriksa apakah rentang waktu berada dalam jam operasional 08.00-21.00
     * dengan durasi minimal 1 jam dan maksimal 8 jam.
     */
    public function isValidOperatingTimeRange(string $startTime, string $endTime): bool
    {
        $startMin = $this->parseTimeToMinutes($startTime);
        $endMin = $this->parseTimeToMinutes($endTime);

        if ($startMin === null || $endMin === null) {
            return false;
        }

        $duration = $endMin - $startMin;

        return $startMin >= self::OPEN_MINUTES
            && $endMin <= self::CLOSE_MINUTES
            && $duration >= self::MIN_DURATION_MINUTES
            && $duration <= self::MAX_DURATION_MINUTES;
    }

    /**
     * Menghitung durasi dalam menit dari dua waktu valid.
     */
    public function calculateDurationMinutes(string $startTime, string $endTime): int
    {
        $startMin = $this->parseTimeToMinutes($startTime);
        $endMin = $this->parseTimeToMinutes($endTime);

        if ($startMin === null || $endMin === null || $endMin <= $startMin) {
            return 0;
        }

        return $endMin - $startMin;
    }

    /**
     * Menghitung total harga booking di server berdasarkan tarif per jam ruang.
     */
    public function calculateTotalPrice(Room $room, int $durationMinutes): int
    {
        return (int) round(($durationMinutes / 60) * $room->hourly_rate);
    }

    /**
     * Memeriksa apakah ada booking aktif pada ruang dan tanggal yang sama
     * yang tumpang tindih (termasuk irisan sebagian).
     * Slot bersebelahan persis (mis. 08:00-10:00 dan 10:00-12:00) diperbolehkan.
     */
    public function hasOverlap(
        int $roomId,
        string $bookingDate,
        string $startTime,
        string $endTime,
        ?int $ignoreBookingId = null
    ): bool {
        $normStart = $this->normalizeTime($startTime);
        $normEnd = $this->normalizeTime($endTime);

        return Booking::query()
            ->where('room_id', $roomId)
            ->whereDate('booking_date', $bookingDate)
            ->where('status', Booking::STATUS_CONFIRMED)
            ->when($ignoreBookingId !== null, fn ($q) => $q->where('id', '!=', $ignoreBookingId))
            ->where('start_time', '<', $normEnd)
            ->where('end_time', '>', $normStart)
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
            ->setTimezone($cancelledAt->getTimezone())
            ->setTimeFromTimeString($booking->start_time);

        $minutesUntilStart = $cancelledAt->diffInMinutes($startDateTime, false);

        if ($minutesUntilStart < self::LATE_CANCEL_THRESHOLD_MINUTES) {
            return (int) round($booking->total_price * self::LATE_CANCEL_FEE_RATE);
        }

        return 0;
    }

    /**
     * Membuat kode booking unik dengan format BK-YYYYMMDD-XXXX.
     */
    public function generateBookingCode(string $bookingDate): string
    {
        $datePart = str_replace('-', '', $bookingDate);

        do {
            $code = 'BK-'.$datePart.'-'.strtoupper(Str::random(4));
        } while (Booking::where('booking_code', $code)->exists());

        return $code;
    }

    /**
     * Memvalidasi aturan bisnis K10 secara atomik dan menyimpan booking baru.
     *
     * @param  array<string, mixed>  $validated
     */
    public function createConfirmedBooking(array $validated, ?int $userId = null): Booking
    {
        $startTime = $this->normalizeTime((string) $validated['start_time']);
        $endTime = $this->normalizeTime((string) $validated['end_time']);

        if (! $this->isValidOperatingTimeRange($startTime, $endTime)) {
            throw ValidationException::withMessages([
                'start_time' => [
                    'Booking harus berada dalam jam operasional 08.00-21.00 dengan durasi antara 1 hingga 8 jam.',
                ],
            ]);
        }

        return DB::transaction(function () use ($validated, $startTime, $endTime, $userId) {
            /** @var Room $room */
            $room = Room::query()->whereKey($validated['room_id'])->lockForUpdate()->firstOrFail();

            if (! $room->is_active) {
                throw ValidationException::withMessages([
                    'room_id' => ['Ruang yang dipilih sedang tidak aktif.'],
                ]);
            }

            $participantsCount = (int) $validated['participants_count'];
            if (! $this->isWithinCapacity($room, $participantsCount)) {
                throw ValidationException::withMessages([
                    'participants_count' => [
                        "Jumlah peserta ({$participantsCount}) melebihi kapasitas maksimal ruang {$room->name} ({$room->capacity} peserta).",
                    ],
                ]);
            }

            if ($this->hasOverlap($room->id, (string) $validated['booking_date'], $startTime, $endTime)) {
                throw ValidationException::withMessages([
                    'start_time' => [
                        "Jadwal {$room->name} pada {$validated['booking_date']} pukul ".substr($startTime, 0, 5).'-'.substr($endTime, 0, 5).' bertabrakan dengan booking lain.',
                    ],
                ]);
            }

            $durationMinutes = $this->calculateDurationMinutes($startTime, $endTime);
            $durationHours = (int) ceil($durationMinutes / 60);
            $totalPrice = $this->calculateTotalPrice($room, $durationMinutes);

            return Booking::create([
                'booking_code' => $this->generateBookingCode((string) $validated['booking_date']),
                'user_id' => $userId,
                'room_id' => $room->id,
                'booker_name' => trim((string) $validated['booker_name']),
                'booker_email' => trim((string) $validated['booker_email']),
                'booking_date' => $validated['booking_date'],
                'start_time' => $startTime,
                'end_time' => $endTime,
                'duration_hours' => $durationHours,
                'participants_count' => $participantsCount,
                'total_price' => $totalPrice,
                'status' => Booking::STATUS_CONFIRMED,
                'cancellation_fee' => 0,
                'notes' => isset($validated['notes']) ? trim((string) $validated['notes']) : null,
            ]);
        });
    }

    /**
     * Membatalkan booking aktif secara atomik dan menghitung denda 50% bila < 2 jam.
     *
     * @return array{booking: Booking, fee: int}
     */
    public function cancelConfirmedBooking(Booking $booking): array
    {
        return DB::transaction(function () use ($booking) {
            /** @var Booking $locked */
            $locked = Booking::query()->whereKey($booking->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === Booking::STATUS_CANCELLED) {
                throw ValidationException::withMessages([
                    'status' => ['Booking ini sudah dibatalkan sebelumnya.'],
                ]);
            }

            $cancelledAt = now();
            $fee = $this->calculateCancellationFee($locked, $cancelledAt);

            $locked->update([
                'status' => Booking::STATUS_CANCELLED,
                'cancelled_at' => $cancelledAt,
                'cancellation_fee' => $fee,
            ]);

            return [
                'booking' => $locked->fresh('room'),
                'fee' => $fee,
            ];
        });
    }
}
