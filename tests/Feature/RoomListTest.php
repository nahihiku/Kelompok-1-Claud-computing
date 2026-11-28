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
}
