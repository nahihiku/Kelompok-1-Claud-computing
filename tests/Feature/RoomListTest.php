<?php

namespace Tests\Feature;

use App\Models\Room;
use Database\Seeders\RoomSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RoomListTest extends TestCase
{
    use RefreshDatabase;

    public function test_homepage_renders_ruangkita_and_seeded_rooms(): void
    {
        $this->withoutVite();
        $this->seed(RoomSeeder::class);

        $response = $this->get('/');

        $response->assertStatus(200)
            ->assertSee('RuangKita')
            ->assertSee('Ruang Merapi');
    }

    public function test_api_rooms_returns_active_rooms(): void
    {
        $this->seed(RoomSeeder::class);

        $response = $this->getJson('/api/rooms');

        $response->assertStatus(200)
            ->assertJsonCount(4, 'data')
            ->assertJsonFragment(['code' => 'RK-A01', 'name' => 'Ruang Merapi']);
    }

    public function test_api_room_detail_returns_single_room(): void
    {
        $room = Room::create([
            'code' => 'RK-TEST',
            'name' => 'Ruang Uji',
            'capacity' => 8,
            'facilities' => ['Proyektor', 'AC'],
            'hourly_rate' => 150000,
            'is_active' => true,
        ]);

        $response = $this->getJson("/api/rooms/{$room->id}");

        $response->assertStatus(200)
            ->assertJsonPath('data.code', 'RK-TEST')
            ->assertJsonPath('data.capacity', 8);
    }

        public function test_inactive_rooms_are_excluded_from_homepage_and_api_list(): void
    {
        $this->withoutVite();
        
        Room::create([
            'code' => 'RK-ACT',
            'name' => 'Ruang Aktif',
            'capacity' => 6,
            'facilities' => ['AC'],
            'hourly_rate' => 100000,
            'is_active' => true,
        ]);

        Room::create([
            'code' => 'RK-OFF',
            'name' => 'Ruang Nonaktif',
            'capacity' => 6,
            'facilities' => ['AC'],
            'hourly_rate' => 100000,
            'is_active' => false,
        ]);

        $this->getJson('/api/rooms')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonFragment(['code' => 'RK-ACT'])
            ->assertJsonMissing(['code' => 'RK-OFF']);

        $this->get('/')
            ->assertStatus(200)
            ->assertSee('Ruang Aktif')
            ->assertDontSee('Ruang Nonaktif');
    }

    public function test_api_room_detail_returns_404_when_room_does_not_exist(): void
    {
        $this->getJson('/api/rooms/999999')
            ->assertStatus(404);
    }

    public function test_room_seeder_is_idempotent(): void
    {
        $this->seed(RoomSeeder::class);
        $this->seed(RoomSeeder::class);

        $this->assertDatabaseCount('rooms', 4);
        $this->assertDatabaseCount('bookings', 2);
    }
}
