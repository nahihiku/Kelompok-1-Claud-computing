<?php

namespace Tests\Feature;

use App\Models\Room;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RoomCrudTest extends TestCase
{
    use RefreshDatabase;

    public function test_can_create_update_and_delete_room(): void
    {
        // Create
        $createResponse = $this->postJson('/api/rooms', [
            'code' => 'rk-k10',
            'name' => 'Ruang Kerinci',
            'capacity' => 10,
            'facilities' => ['Proyektor 4K', 'Whiteboard', 'AC'],
            'hourly_rate' => 180000,
            'is_active' => true,
        ]);

        $createResponse->assertStatus(201)
            ->assertJsonPath('data.code', 'RK-K10')
            ->assertJsonPath('data.name', 'Ruang Kerinci')
            ->assertJsonPath('data.capacity', 10)
            ->assertJsonPath('data.hourly_rate', 180000);

        $roomId = $createResponse->json('data.id');

        // Duplicate code rejected
        $this->postJson('/api/rooms', [
            'code' => 'RK-K10',
            'name' => 'Ruang Duplikat',
            'capacity' => 5,
            'facilities' => ['AC'],
            'hourly_rate' => 100000,
        ])->assertStatus(422)->assertJsonValidationErrors(['code']);

        // Update
        $updateResponse = $this->putJson("/api/rooms/{$roomId}", [
            'name' => 'Ruang Kerinci Executive',
            'capacity' => 14,
            'hourly_rate' => 250000,
        ]);

        $updateResponse->assertStatus(200)
            ->assertJsonPath('data.name', 'Ruang Kerinci Executive')
            ->assertJsonPath('data.capacity', 14)
            ->assertJsonPath('data.hourly_rate', 250000);

        // Delete
        $this->deleteJson("/api/rooms/{$roomId}")
            ->assertStatus(200);

        $this->assertDatabaseMissing('rooms', ['id' => $roomId]);
    }
}
