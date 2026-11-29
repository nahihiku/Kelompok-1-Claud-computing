<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Room;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class QaApiEdgeCasesTest extends TestCase
{
    use RefreshDatabase;

    public function test_room_api_supports_patch_search_include_inactive_and_rejects_invalid_payload(): void
    {
        $active = Room::create([
            'code' => 'RK-QA1',
            'name' => 'Ruang QA Aktif',
            'capacity' => 8,
            'facilities' => ['AC', 'TV'],
            'hourly_rate' => 120000,
            'is_active' => true,
        ]);

        $inactive = Room::create([
            'code' => 'RK-QA2',
            'name' => 'Ruang QA Nonaktif',
            'capacity' => 6,
            'facilities' => ['AC'],
            'hourly_rate' => 100000,
            'is_active' => false,
        ]);

        // Filter search + include_inactive
        $this->getJson('/api/rooms?include_inactive=1&search=Nonaktif')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonFragment(['code' => 'RK-QA2']);

        // PATCH sebagian field
        $this->patchJson("/api/rooms/{$active->id}", [
            'capacity' => 12,
        ])->assertStatus(200)
            ->assertJsonPath('data.capacity', 12);

        // Validasi negatif payload room
        $this->postJson('/api/rooms', [
            'code' => 'RK-BAD',
            'name' => 'Ruang Invalid',
            'capacity' => 0,
            'facilities' => [],
            'hourly_rate' => 500,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['capacity', 'facilities', 'hourly_rate']);

        $this->assertDatabaseHas('rooms', ['id' => $inactive->id, 'is_active' => false]);
    }

    public function test_booking_and_availability_handle_inactive_room_correctly(): void
    {
        $inactiveRoom = Room::create([
            'code' => 'RK-INACT',
            'name' => 'Ruang Maintenance',
            'capacity' => 10,
            'facilities' => ['Proyektor'],
            'hourly_rate' => 150000,
            'is_active' => false,
        ]);

        // Booking ke ruang nonaktif harus ditolak 422 pada room_id
        $this->postJson('/api/bookings', [
            'room_id' => $inactiveRoom->id,
            'booker_name' => 'Nadhif QA',
            'booker_email' => 'nadhif@ruangkita.local',
            'booking_date' => '2026-12-22',
            'start_time' => '09:00',
            'end_time' => '11:00',
            'participants_count' => 4,
        ])->assertStatus(422)
            ->assertJsonValidationErrors(['room_id']);

        // Cek availability ruang nonaktif: seluruh 13 slot harus tidak tersedia
        $this->getJson("/api/rooms/{$inactiveRoom->id}/availability?date=2026-12-22")
            ->assertStatus(200)
            ->assertJsonPath('summary.total_slots', 13)
            ->assertJsonPath('summary.available_slots', 0);
    }

    public function test_bookings_and_calendar_endpoints_support_query_filters(): void
    {
        $roomA = Room::create([
            'code' => 'RK-FLT-A',
            'name' => 'Ruang Filter A',
            'capacity' => 8,
            'facilities' => ['AC'],
            'hourly_rate' => 100000,
            'is_active' => true,
        ]);

        $roomB = Room::create([
            'code' => 'RK-FLT-B',
            'name' => 'Ruang Filter B',
            'capacity' => 8,
            'facilities' => ['AC'],
            'hourly_rate' => 100000,
            'is_active' => true,
        ]);

        Booking::create([
            'booking_code' => 'BK-FLT-001',
            'room_id' => $roomA->id,
            'booker_name' => 'Nadhif',
            'booker_email' => 'nadhif@ruangkita.local',
            'booking_date' => '2026-12-25',
            'start_time' => '09:00:00',
            'end_time' => '11:00:00',
            'duration_hours' => 2,
            'participants_count' => 4,
            'total_price' => 200000,
            'status' => Booking::STATUS_CONFIRMED,
        ]);

        Booking::create([
            'booking_code' => 'BK-FLT-002',
            'room_id' => $roomB->id,
            'booker_name' => 'Andika',
            'booker_email' => 'andika@ruangkita.local',
            'booking_date' => '2026-12-25',
            'start_time' => '13:00:00',
            'end_time' => '15:00:00',
            'duration_hours' => 2,
            'participants_count' => 3,
            'total_price' => 200000,
            'status' => Booking::STATUS_CANCELLED,
            'cancellation_fee' => 100000,
        ]);

        // Filter GET /api/bookings berdasarkan status & search
        $this->getJson('/api/bookings?status=confirmed&search=Nadhif')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonFragment(['booking_code' => 'BK-FLT-001']);

        // Default GET /api/calendar menyembunyikan status cancelled
        $this->getJson('/api/calendar?month=2026-12')
            ->assertStatus(200)
            ->assertJsonPath('total_bookings', 1);

        // Dengan include_cancelled=1 & filter room_id
        $this->getJson("/api/calendar?month=2026-12&room_id={$roomB->id}&include_cancelled=1")
            ->assertStatus(200)
            ->assertJsonPath('total_bookings', 1)
            ->assertJsonFragment(['booking_code' => 'BK-FLT-002']);
    }
}