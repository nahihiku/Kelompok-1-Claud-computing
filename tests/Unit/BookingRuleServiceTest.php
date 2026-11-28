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
}
