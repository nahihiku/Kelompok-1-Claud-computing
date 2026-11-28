<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Room;
use App\Services\BookingRuleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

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

        $startTime = $this->rules->normalizeTime($validated['start_time']);
        $endTime = $this->rules->normalizeTime($validated['end_time']);

        if (! $this->rules->isValidOperatingTimeRange($startTime, $endTime)) {
            throw ValidationException::withMessages([
                'start_time' => [
                    'Booking harus berada dalam jam operasional 08.00-21.00 dengan durasi antara 1 hingga 8 jam.',
                ],
            ]);
        }

        $booking = DB::transaction(function () use ($validated, $startTime, $endTime) {
            /** @var Room $room */
            $room = Room::query()->whereKey($validated['room_id'])->lockForUpdate()->firstOrFail();

            if (! $room->is_active) {
                throw ValidationException::withMessages([
                    'room_id' => ['Ruang yang dipilih sedang tidak aktif.'],
                ]);
            }

            if (! $this->rules->isWithinCapacity($room, (int) $validated['participants_count'])) {
                throw ValidationException::withMessages([
                    'participants_count' => [
                        "Jumlah peserta ({$validated['participants_count']}) melebihi kapasitas maksimal ruang {$room->name} ({$room->capacity} peserta).",
                    ],
                ]);
            }

            if ($this->rules->hasOverlap($room->id, $validated['booking_date'], $startTime, $endTime)) {
                throw ValidationException::withMessages([
                    'start_time' => [
                        "Jadwal {$room->name} pada {$validated['booking_date']} pukul ".substr($startTime, 0, 5).'-'.substr($endTime, 0, 5).' bertabrakan dengan booking lain.',
                    ],
                ]);
            }

            $durationMinutes = $this->rules->calculateDurationMinutes($startTime, $endTime);
            $durationHours = (int) ceil($durationMinutes / 60);
            $totalPrice = $this->rules->calculateTotalPrice($room, $durationMinutes);

            return Booking::create([
                'booking_code' => $this->rules->generateBookingCode($validated['booking_date']),
                'room_id' => $room->id,
                'booker_name' => trim($validated['booker_name']),
                'booker_email' => trim($validated['booker_email']),
                'booking_date' => $validated['booking_date'],
                'start_time' => $startTime,
                'end_time' => $endTime,
                'duration_hours' => $durationHours,
                'participants_count' => (int) $validated['participants_count'],
                'total_price' => $totalPrice,
                'status' => Booking::STATUS_CONFIRMED,
                'cancellation_fee' => 0,
                'notes' => isset($validated['notes']) ? trim((string) $validated['notes']) : null,
            ]);
        });

        return response()->json([
            'message' => 'Booking ruang berhasil dikonfirmasi.',
            'data' => $booking->load('room'),
        ], 201);
    }

    public function cancel(Booking $booking): JsonResponse
    {
        $result = DB::transaction(function () use ($booking) {
            /** @var Booking $locked */
            $locked = Booking::query()->whereKey($booking->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === Booking::STATUS_CANCELLED) {
                throw ValidationException::withMessages([
                    'status' => ['Booking ini sudah dibatalkan sebelumnya.'],
                ]);
            }

            $cancelledAt = now();
            $fee = $this->rules->calculateCancellationFee($locked, $cancelledAt);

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
