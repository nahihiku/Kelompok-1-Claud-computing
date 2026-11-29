<?php

namespace Tests\Unit;

use App\Models\Booking;
use App\Models\Room;
use App\Services\BookingRuleService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BookingRuleServiceTest extends TestCase
{
    use RefreshDatabase;

    private BookingRuleService $rules;

    protected function setUp(): void
    {
        parent::setUp();
        $this->rules = new BookingRuleService();
    }

    public function test_participants_count_must_not_exceed_room_capacity(): void
    {
        $room = Room::create([
            'code' => 'RK-CAP',
            'name' => 'Ruang Kapasitas',
            'capacity' => 6,
            'facilities' => ['AC'],
            'hourly_rate' => 100000,
        ]);

        $this->assertTrue($this->rules->isWithinCapacity($room, 1));
        $this->assertTrue($this->rules->isWithinCapacity($room, 6));
        $this->assertFalse($this->rules->isWithinCapacity($room, 0));
        $this->assertFalse($this->rules->isWithinCapacity($room, 7));
    }

    public function test_operating_hours_and_duration_rules(): void
    {
        // Valid: dalam 08.00-21.00 dan durasi 1-8 jam
        $this->assertTrue($this->rules->isValidOperatingSlot(8, 9));
        $this->assertTrue($this->rules->isValidOperatingSlot(13, 21));

        // Invalid: di luar jam operasional atau durasi < 1 atau > 8 jam
        $this->assertFalse($this->rules->isValidOperatingSlot(7, 9));
        $this->assertFalse($this->rules->isValidOperatingSlot(20, 22));
        $this->assertFalse($this->rules->isValidOperatingSlot(10, 10));
        $this->assertFalse($this->rules->isValidOperatingSlot(8, 17));
    }

    public function test_overlap_detection_rejects_partial_overlap_and_allows_adjacent_slots(): void
    {
        $room = Room::create([
            'code' => 'RK-OVL',
            'name' => 'Ruang Overlap',
            'capacity' => 10,
            'facilities' => ['Proyektor'],
            'hourly_rate' => 150000,
        ]);

        Booking::create([
            'booking_code' => 'BK-OVL-001',
            'room_id' => $room->id,
            'booker_name' => 'Budi',
            'booker_email' => 'budi@ruangkita.local',
            'booking_date' => '2026-12-10',
            'start_time' => '10:00:00',
            'end_time' => '13:00:00',
            'duration_hours' => 3,
            'participants_count' => 4,
            'total_price' => 450000,
            'status' => Booking::STATUS_CONFIRMED,
        ]);

        // Irisan sebagian di awal, akhir, dan tengah -> harus terdeteksi overlap
        $this->assertTrue($this->rules->hasOverlap($room->id, '2026-12-10', '09:00:00', '11:00:00'));
        $this->assertTrue($this->rules->hasOverlap($room->id, '2026-12-10', '12:00:00', '14:00:00'));
        $this->assertTrue($this->rules->hasOverlap($room->id, '2026-12-10', '11:00:00', '12:00:00'));

        // Slot bersebelahan persis (08:00-10:00 dan 13:00-15:00) -> tidak overlap
        $this->assertFalse($this->rules->hasOverlap($room->id, '2026-12-10', '08:00:00', '10:00:00'));
        $this->assertFalse($this->rules->hasOverlap($room->id, '2026-12-10', '13:00:00', '15:00:00'));
    }

    public function test_cancellation_less_than_two_hours_before_start_incurs_fifty_percent_fee(): void
    {
        $room = Room::create([
            'code' => 'RK-CNC',
            'name' => 'Ruang Denda',
            'capacity' => 8,
            'facilities' => ['AC'],
            'hourly_rate' => 200000,
        ]);

        $booking = Booking::create([
            'booking_code' => 'BK-CNC-001',
            'room_id' => $room->id,
            'booker_name' => 'Siti',
            'booker_email' => 'siti@ruangkita.local',
            'booking_date' => '2026-12-10',
            'start_time' => '14:00:00',
            'end_time' => '16:00:00',
            'duration_hours' => 2,
            'participants_count' => 4,
            'total_price' => 400000,
            'status' => Booking::STATUS_CONFIRMED,
        ]);

        // Batal 3 jam sebelum mulai -> denda Rp 0
        $earlyCancel = Carbon::parse('2026-12-10 11:00:00');
        $this->assertSame(0, $this->rules->calculateCancellationFee($booking, $earlyCancel));

        // Batal tepat 2 jam sebelum mulai -> denda Rp 0
        $exactTwoHours = Carbon::parse('2026-12-10 12:00:00');
        $this->assertSame(0, $this->rules->calculateCancellationFee($booking, $exactTwoHours));

        // Batal 1 jam 30 menit sebelum mulai (< 2 jam) -> denda 50% (Rp 200.000)
        $lateCancel = Carbon::parse('2026-12-10 12:30:00');
        $this->assertSame(200000, $this->rules->calculateCancellationFee($booking, $lateCancel));
    }

        public function test_operating_hours_boundaries_and_invalid_ranges(): void
    {
        // Batas valid: tepat jam buka (1 jam), maksimal 8 jam, tepat sebelum tutup
        $this->assertTrue($this->rules->isValidOperatingSlot(8, 9));
        $this->assertTrue($this->rules->isValidOperatingSlot(8, 16));
        $this->assertTrue($this->rules->isValidOperatingSlot(20, 21));

        // Batas tidak valid: sebelum buka, lewat tutup, atau jam terbalik
        $this->assertFalse($this->rules->isValidOperatingSlot(7, 8));
        $this->assertFalse($this->rules->isValidOperatingSlot(21, 22));
        $this->assertFalse($this->rules->isValidOperatingSlot(12, 10));
    }

    public function test_cancelled_booking_does_not_block_new_booking_slot(): void
    {
        $room = Room::create([
            'code' => 'RK-CAN',
            'name' => 'Ruang Batal',
            'capacity' => 8,
            'facilities' => ['AC'],
            'hourly_rate' => 120000,
        ]);

        Booking::create([
            'booking_code' => 'BK-CAN-001',
            'room_id' => $room->id,
            'booker_name' => 'Andi',
            'booker_email' => 'andi@ruangkita.local',
            'booking_date' => '2026-12-10',
            'start_time' => '10:00:00',
            'end_time' => '12:00:00',
            'duration_hours' => 2,
            'participants_count' => 3,
            'total_price' => 240000,
            'status' => Booking::STATUS_CANCELLED,
        ]);

        // Slot yang sama harus bebas karena booking sebelumnya sudah dibatalkan
        $this->assertFalse($this->rules->hasOverlap($room->id, '2026-12-10', '10:00:00', '12:00:00'));
    }

    public function test_overlap_check_ignores_specified_booking_and_isolates_room_or_date(): void
    {
        $roomA = Room::create([
            'code' => 'RK-ISO-A',
            'name' => 'Ruang Isolasi A',
            'capacity' => 10,
            'facilities' => ['Proyektor'],
            'hourly_rate' => 150000,
        ]);

        $roomB = Room::create([
            'code' => 'RK-ISO-B',
            'name' => 'Ruang Isolasi B',
            'capacity' => 10,
            'facilities' => ['Proyektor'],
            'hourly_rate' => 150000,
        ]);

        $booking = Booking::create([
            'booking_code' => 'BK-ISO-001',
            'room_id' => $roomA->id,
            'booker_name' => 'Rina',
            'booker_email' => 'rina@ruangkita.local',
            'booking_date' => '2026-12-10',
            'start_time' => '10:00:00',
            'end_time' => '13:00:00',
            'duration_hours' => 3,
            'participants_count' => 5,
            'total_price' => 450000,
            'status' => Booking::STATUS_CONFIRMED,
        ]);

        // Menyelimuti slot yang sudah terpakai -> overlap
        $this->assertTrue($this->rules->hasOverlap($roomA->id, '2026-12-10', '09:00:00', '14:00:00'));

        // Mengabaikan ID booking sendiri (skenario update/reschedule) -> tidak overlap
        $this->assertFalse($this->rules->hasOverlap($roomA->id, '2026-12-10', '10:00:00', '13:00:00', $booking->id));

        // Ruang berbeda atau tanggal berbeda -> tidak overlap
        $this->assertFalse($this->rules->hasOverlap($roomB->id, '2026-12-10', '10:00:00', '13:00:00'));
        $this->assertFalse($this->rules->hasOverlap($roomA->id, '2026-12-11', '10:00:00', '13:00:00'));
    }

    public function test_cancellation_boundary_at_119_minutes_and_after_start_incurs_fifty_percent_fee(): void
    {
        $room = Room::create([
            'code' => 'RK-BDR',
            'name' => 'Ruang Batas Denda',
            'capacity' => 6,
            'facilities' => ['AC'],
            'hourly_rate' => 150000,
        ]);

        $booking = Booking::create([
            'booking_code' => 'BK-BDR-001',
            'room_id' => $room->id,
            'booker_name' => 'Dina',
            'booker_email' => 'dina@ruangkita.local',
            'booking_date' => '2026-12-10',
            'start_time' => '14:00:00',
            'end_time' => '16:00:00',
            'duration_hours' => 2,
            'participants_count' => 3,
            'total_price' => 300000,
            'status' => Booking::STATUS_CONFIRMED,
        ]);

        // 119 menit sebelum mulai (< 2 jam) -> denda 50% (Rp 150.000)
        $justUnderTwoHours = Carbon::parse('2026-12-10 12:01:00');
        $this->assertSame(150000, $this->rules->calculateCancellationFee($booking, $justUnderTwoHours));

        // Sudah melewati waktu mulai -> tetap kena denda 50% (Rp 150.000)
        $afterStart = Carbon::parse('2026-12-10 14:30:00');
        $this->assertSame(150000, $this->rules->calculateCancellationFee($booking, $afterStart));
    }

        public function test_time_range_parsing_duration_and_server_price_calculation(): void
    {
        $room = Room::create([
            'code' => 'RK-PRC',
            'name' => 'Ruang Tarif',
            'capacity' => 6,
            'facilities' => ['AC'],
            'hourly_rate' => 100000,
        ]);

        $this->assertSame('08:30:00', $this->rules->normalizeTime('08:30'));
        $this->assertNull($this->rules->parseTimeToMinutes('25:00'));

        // Rentang menit valid (90 menit) vs < 60 menit vs format jam tidak valid
        $this->assertTrue($this->rules->isValidOperatingTimeRange('08:30', '10:00'));
        $this->assertFalse($this->rules->isValidOperatingTimeRange('10:00', '10:45'));
        $this->assertFalse($this->rules->isValidOperatingTimeRange('25:00', '26:00'));

        $minutes = $this->rules->calculateDurationMinutes('08:30', '10:00');
        $this->assertSame(90, $minutes);
        $this->assertSame(150000, $this->rules->calculateTotalPrice($room, $minutes));
    }
}
