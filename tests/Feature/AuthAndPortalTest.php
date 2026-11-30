<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Room;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Socialite\Contracts\User as SocialiteUserContract;
use Laravel\Socialite\Facades\Socialite;
use Mockery;
use Tests\TestCase;

class AuthAndPortalTest extends TestCase
{
    use RefreshDatabase;

    public function test_landing_login_and_register_routes_render_successfully(): void
    {
        $this->withoutVite();

        $this->get('/')->assertStatus(200)->assertSee('RuangKita');
        $this->get('/login')->assertStatus(200)->assertSee('RuangKita');
        $this->get('/register')->assertStatus(200)->assertSee('RuangKita');
        $this->get('/app')->assertStatus(200)->assertSee('RuangKita');
    }

    public function test_user_can_register_login_and_logout(): void
    {
        $register = $this->postJson('/auth/register', [
            'name' => 'Andika Member',
            'email' => 'andika@ruangkita.local',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
        ]);

        $register->assertStatus(201)
            ->assertJsonPath('user.role', User::ROLE_USER)
            ->assertJsonPath('user.email', 'andika@ruangkita.local');

        $this->getJson('/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('user.email', 'andika@ruangkita.local');

        $this->postJson('/auth/logout')->assertStatus(200);

        $this->getJson('/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('user', null);

        $this->postJson('/auth/login', [
            'email' => 'andika@ruangkita.local',
            'password' => 'secret123',
        ])->assertStatus(200)
            ->assertJsonPath('user.name', 'Andika Member');
    }

    public function test_user_portal_enforces_ownership_and_admin_role_isolation(): void
    {
        $room = Room::create([
            'code' => 'RK-AUTH-01',
            'name' => 'Ruang Auth',
            'capacity' => 8,
            'facilities' => ['AC', 'Wi-Fi'],
            'hourly_rate' => 150000,
            'is_active' => true,
        ]);

        $userA = User::create([
            'name' => 'User Satu',
            'email' => 'user1@ruangkita.local',
            'password' => Hash::make('password123'),
            'role' => User::ROLE_USER,
        ]);

        $userB = User::create([
            'name' => 'User Dua',
            'email' => 'user2@ruangkita.local',
            'password' => Hash::make('password123'),
            'role' => User::ROLE_USER,
        ]);

        $admin = User::create([
            'name' => 'Admin Utama',
            'email' => 'admin@ruangkita.local',
            'password' => Hash::make('password123'),
            'role' => User::ROLE_ADMIN,
        ]);

        // User A creates a booking via /my/bookings
        $this->actingAs($userA)
            ->postJson('/my/bookings', [
                'room_id' => $room->id,
                'booking_date' => now()->addDays(2)->toDateString(),
                'start_time' => '09:00',
                'end_time' => '11:00',
                'participants_count' => 4,
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.user_id', $userA->id)
            ->assertJsonPath('data.booker_email', 'user1@ruangkita.local');

        $bookingA = Booking::firstOrFail();

        // User B cannot see User A's booking in /my/bookings
        $this->actingAs($userB)
            ->getJson('/my/bookings')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data');

        // User B cannot cancel User A's booking
        $this->actingAs($userB)
            ->postJson("/my/bookings/{$bookingA->id}/cancel")
            ->assertStatus(403);

        // Regular user cannot create room via /admin/rooms
        $this->actingAs($userA)
            ->postJson('/admin/rooms', [
                'code' => 'RK-HACK',
                'name' => 'Unauthorized',
                'capacity' => 5,
                'facilities' => ['AC'],
                'hourly_rate' => 100000,
            ])
            ->assertStatus(403);

        // Admin CAN create room via /admin/rooms and cancel any booking
        $this->actingAs($admin)
            ->postJson('/admin/rooms', [
                'code' => 'RK-ADM-01',
                'name' => 'Ruang Admin',
                'capacity' => 10,
                'facilities' => ['TV'],
                'hourly_rate' => 200000,
            ])
            ->assertStatus(201);

        $this->actingAs($admin)
            ->postJson("/admin/bookings/{$bookingA->id}/cancel")
            ->assertStatus(200)
            ->assertJsonPath('data.status', Booking::STATUS_CANCELLED);
    }

    public function test_google_oauth_handles_unconfigured_state_and_callback_creates_user(): void
    {
        config([
            'services.google.client_id' => null,
            'services.google.client_secret' => null,
        ]);

        // Gracefully redirects instead of 500 when Google OAuth keys are empty
        $this->get('/auth/google/redirect')
            ->assertRedirect('/login?google_error=not_configured');

        config([
            'services.google.client_id' => 'test-client-id',
            'services.google.client_secret' => 'test-client-secret',
        ]);

        $socialiteUser = Mockery::mock(SocialiteUserContract::class);
        $socialiteUser->shouldReceive('getId')->andReturn('google-uid-12345');
        $socialiteUser->shouldReceive('getEmail')->andReturn('naufal.google@gmail.com');
        $socialiteUser->shouldReceive('getName')->andReturn('Naufal Google');
        $socialiteUser->shouldReceive('getAvatar')->andReturn('https://example.com/avatar.png');

        $driver = Mockery::mock();
        $driver->shouldReceive('user')->once()->andReturn($socialiteUser);

        Socialite::shouldReceive('driver')->with('google')->once()->andReturn($driver);

        $this->get('/auth/google/callback')
            ->assertRedirect('/app');

        $this->assertAuthenticated();
        $this->assertDatabaseHas('users', [
            'email' => 'naufal.google@gmail.com',
            'google_id' => 'google-uid-12345',
            'role' => User::ROLE_USER,
        ]);
    }
}
