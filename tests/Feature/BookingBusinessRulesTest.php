<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Room;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BookingBusinessRulesTest extends TestCase
{
    use RefreshDatabase;

    private Room $room;

    protected function setUp(): void
    {
        parent::setUp();

        $this->room = Room::create([
            'code' => 'RK-TEST-01',
            'name' => 'Ruang Merapi',
            'capacity' => 8,
            'facilities' => ['Smart TV', 'Whiteboard', 'AC'],
            'hourly_rate' => 150000,
            'is_active' => true,
        ]);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_can_create_booking_and_server_calculates_total_price(): void
    {
        $response = $this->postJson('/api/bookings', [
            'room_id' => $this->room->id,
            'booker_name' => 'Muh Naufal',
            'booker_email' => 'naufal@ruangkita.local',
            'booking_date' => '2026-12-15',
            'start_time' => '09:00',
            'end_time' => '12:00',
            'participants_count' => 6,
            'notes' => 'Diskusi arsitektur',
        ]);

        $response->assertStatus(201)
            ->assertJsonPath('data.duration_hours', 3)
            ->assertJsonPath('data.total_price', 450000)
            ->assertJsonPath('data.status', Booking::STATUS_CONFIRMED);
    }

    public function test_rejects_overlapping_bookings_including_partial_overlap_but_allows_adjacent(): void
    {
        // Booking awal 10:00 - 13:00
        $this->postJson('/api/bookings', [
            'room_id' => $this->room->id,
            'booker_name' => 'Pemesan Pertama',
            'booker_email' => 'pertama@ruangkita.local',
            'booking_date' => '2026-12-15',
            'start_time' => '10:00',
            'end_time' => '13:00',
            'participants_count' => 4,
        ])->assertStatus(201);

        // Irisan sebagian di awal (09:00 - 11:00) -> ditolak
        $this->postJson('/api/bookings', [
            'room_id' => $this->room->id,
            'booker_name' => 'Irisan Awal',
            'booker_email' => 'awal@ruangkita.local',
            'booking_date' => '2026-12-15',
            'start_time' => '09:00',
            'end_time' => '11:00',
            'participants_count' => 4,
        ])->assertStatus(422)->assertJsonValidationErrors(['start_time']);

        // Irisan sebagian di akhir (12:00 - 14:00) -> ditolak
        $this->postJson('/api/bookings', [
            'room_id' => $this->room->id,
            'booker_name' => 'Irisan Akhir',
            'booker_email' => 'akhir@ruangkita.local',
            'booking_date' => '2026-12-15',
            'start_time' => '12:00',
            'end_time' => '14:00',
            'participants_count' => 4,
        ])->assertStatus(422)->assertJsonValidationErrors(['start_time']);

        // Bersebelahan persis (13:00 - 15:00) -> diterima
        $this->postJson('/api/bookings', [
            'room_id' => $this->room->id,
            'booker_name' => 'Slot Bersebelahan',
            'booker_email' => 'sebelah@ruangkita.local',
            'booking_date' => '2026-12-15',
            'start_time' => '13:00',
            'end_time' => '15:00',
            'participants_count' => 4,
        ])->assertStatus(201);
    }

    public function test_rejects_booking_when_participants_exceed_room_capacity(): void
    {
        $this->postJson('/api/bookings', [
            'room_id' => $this->room->id,
            'booker_name' => 'Tim Besar',
            'booker_email' => 'besar@ruangkita.local',
            'booking_date' => '2026-12-15',
            'start_time' => '09:00',
            'end_time' => '11:00',
            'participants_count' => 9, // kapasitas ruang hanya 8
        ])->assertStatus(422)->assertJsonValidationErrors(['participants_count']);
    }

    public function test_enforces_operating_hours_and_duration_between_1_and_8_hours(): void
    {
        // Sebelum 08:00 -> ditolak
        $this->postJson('/api/bookings', [
            'room_id' => $this->room->id,
            'booker_name' => 'Terlalu Pagi',
            'booker_email' => 'pagi@ruangkita.local',
            'booking_date' => '2026-12-15',
            'start_time' => '07:00',
            'end_time' => '09:00',
            'participants_count' => 3,
        ])->assertStatus(422)->assertJsonValidationErrors(['start_time']);

        // Melewati 21:00 -> ditolak
        $this->postJson('/api/bookings', [
            'room_id' => $this->room->id,
            'booker_name' => 'Terlalu Malam',
            'booker_email' => 'malam@ruangkita.local',
            'booking_date' => '2026-12-15',
            'start_time' => '20:00',
            'end_time' => '22:00',
            'participants_count' => 3,
        ])->assertStatus(422)->assertJsonValidationErrors(['start_time']);

        // Durasi 9 jam (> 8 jam) -> ditolak
        $this->postJson('/api/bookings', [
            'room_id' => $this->room->id,
            'booker_name' => 'Terlalu Lama',
            'booker_email' => 'lama@ruangkita.local',
            'booking_date' => '2026-12-15',
            'start_time' => '08:00',
            'end_time' => '17:00',
            'participants_count' => 3,
        ])->assertStatus(422)->assertJsonValidationErrors(['start_time']);

        // Durasi 30 menit (< 1 jam) -> ditolak
        $this->postJson('/api/bookings', [
            'room_id' => $this->room->id,
            'booker_name' => 'Terlalu Singkat',
            'booker_email' => 'singkat@ruangkita.local',
            'booking_date' => '2026-12-15',
            'start_time' => '10:00',
            'end_time' => '10:30',
            'participants_count' => 3,
        ])->assertStatus(422)->assertJsonValidationErrors(['start_time']);

        // Tepat 8 jam pada 13:00 - 21:00 -> diterima
        $this->postJson('/api/bookings', [
            'room_id' => $this->room->id,
            'booker_name' => 'Workshop Seharian',
            'booker_email' => 'workshop@ruangkita.local',
            'booking_date' => '2026-12-15',
            'start_time' => '13:00',
            'end_time' => '21:00',
            'participants_count' => 8,
        ])->assertStatus(201)->assertJsonPath('data.duration_hours', 8);
    }

    public function test_cancellation_fee_rules_and_slot_release(): void
    {
        $booking = Booking::create([
            'booking_code' => 'BK-TEST-EARLY',
            'room_id' => $this->room->id,
            'booker_name' => 'Batal Awal',
            'booker_email' => 'early@ruangkita.local',
            'booking_date' => '2026-12-20',
            'start_time' => '14:00:00',
            'end_time' => '16:00:00',
            'duration_hours' => 2,
            'participants_count' => 4,
            'total_price' => 300000,
            'status' => Booking::STATUS_CONFIRMED,
        ]);

        // Batal 3 jam sebelum mulai -> denda Rp 0
        Carbon::setTestNow(Carbon::parse('2026-12-20 11:00:00', config('app.timezone')));

        $this->postJson("/api/bookings/{$booking->id}/cancel")
            ->assertStatus(200)
            ->assertJsonPath('fee_applied', false)
            ->assertJsonPath('cancellation_fee', 0)
            ->assertJsonPath('data.status', Booking::STATUS_CANCELLED);

        // Membatalkan lagi yang sudah batal -> ditolak 422
        $this->postJson("/api/bookings/{$booking->id}/cancel")
            ->assertStatus(422);

        // Slot yang dibatalkan bisa dibooking ulang
        $rebooked = $this->postJson('/api/bookings', [
            'room_id' => $this->room->id,
            'booker_name' => 'Pemesan Pengganti',
            'booker_email' => 'ganti@ruangkita.local',
            'booking_date' => '2026-12-20',
            'start_time' => '14:00',
            'end_time' => '16:00',
            'participants_count' => 5,
        ])->assertStatus(201);

        $rebookedId = $rebooked->json('data.id');

        // Batal 1 jam sebelum mulai (< 2 jam) -> denda 50% = Rp 150.000
        Carbon::setTestNow(Carbon::parse('2026-12-20 13:00:00', config('app.timezone')));

        $this->postJson("/api/bookings/{$rebookedId}/cancel")
            ->assertStatus(200)
            ->assertJsonPath('fee_applied', true)
            ->assertJsonPath('cancellation_fee', 150000);
    }

    public function test_availability_calendar_and_dashboard_endpoints_work(): void
    {
        Booking::create([
            'booking_code' => 'BK-CAL-001',
            'room_id' => $this->room->id,
            'booker_name' => 'Tim QA',
            'booker_email' => 'qa@ruangkita.local',
            'booking_date' => '2026-12-18',
            'start_time' => '10:00:00',
            'end_time' => '12:00:00',
            'duration_hours' => 2,
            'participants_count' => 5,
            'total_price' => 300000,
            'status' => Booking::STATUS_CONFIRMED,
        ]);

        // Availability
        $this->getJson("/api/rooms/{$this->room->id}/availability?date=2026-12-18")
            ->assertStatus(200)
            ->assertJsonPath('summary.total_slots', 13)
            ->assertJsonPath('summary.booked_slots', 2)
            ->assertJsonPath('summary.available_slots', 11);

        // Calendar
        $this->getJson('/api/calendar?month=2026-12')
            ->assertStatus(200)
            ->assertJsonPath('total_bookings', 1)
            ->assertJsonPath('by_date.2026-12-18.0.booking_code', 'BK-CAL-001');

        // Dashboard
        $this->getJson('/api/dashboard')
            ->assertStatus(200)
            ->assertJsonPath('stats.active_rooms', 1)
            ->assertJsonPath('stats.confirmed_bookings', 1)
            ->assertJsonStructure([
                'app_version',
                'stats',
                'weekly_analytics',
                'recent_bookings',
                'rooms',
                'rules',
            ]);
    }
}
