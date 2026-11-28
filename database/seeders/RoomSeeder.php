<?php

namespace Database\Seeders;

use App\Models\Booking;
use App\Models\Room;
use Illuminate\Database\Seeder;

class RoomSeeder extends Seeder
{
    public function run(): void
    {
        $rooms = [
            [
                'code' => 'RK-A01',
                'name' => 'Ruang Merapi',
                'capacity' => 6,
                'facilities' => ['Smart TV 55 inch', 'Whiteboard', 'AC', 'Wi-Fi 100 Mbps'],
                'hourly_rate' => 120000,
                'is_active' => true,
            ],
            [
                'code' => 'RK-B01',
                'name' => 'Ruang Bromo',
                'capacity' => 12,
                'facilities' => ['Proyektor HD', 'Whiteboard', 'Conference Mic', 'AC', 'Wi-Fi 100 Mbps'],
                'hourly_rate' => 220000,
                'is_active' => true,
            ],
            [
                'code' => 'RK-C01',
                'name' => 'Ruang Semeru',
                'capacity' => 20,
                'facilities' => ['Proyektor 4K', 'Sound System', 'Podium', 'Whiteboard', 'AC', 'Wi-Fi 200 Mbps'],
                'hourly_rate' => 350000,
                'is_active' => true,
            ],
            [
                'code' => 'RK-D01',
                'name' => 'Ruang Rinjani',
                'capacity' => 4,
                'facilities' => ['Monitor 32 inch', 'AC', 'Wi-Fi 100 Mbps', 'Stop Kontak Meja'],
                'hourly_rate' => 85000,
                'is_active' => true,
            ],
        ];

        foreach ($rooms as $roomData) {
            Room::firstOrCreate(
                ['code' => $roomData['code']],
                $roomData
            );
        }

        $merapi = Room::where('code', 'RK-A01')->first();
        $bromo = Room::where('code', 'RK-B01')->first();

        if ($merapi) {
            Booking::firstOrCreate(
                ['booking_code' => 'BK-SEED-0001'],
                [
                    'room_id' => $merapi->id,
                    'booker_name' => 'Tim Produk RuangKita',
                    'booker_email' => 'produk@ruangkita.local',
                    'booking_date' => now()->addDay()->toDateString(),
                    'start_time' => '09:00:00',
                    'end_time' => '11:00:00',
                    'duration_hours' => 2,
                    'participants_count' => 5,
                    'total_price' => $merapi->hourly_rate * 2,
                    'status' => Booking::STATUS_CONFIRMED,
                    'notes' => 'Sprint planning mingguan',
                ]
            );
        }

        if ($bromo) {
            Booking::firstOrCreate(
                ['booking_code' => 'BK-SEED-0002'],
                [
                    'room_id' => $bromo->id,
                    'booker_name' => 'Divisi Engineering',
                    'booker_email' => 'engineering@ruangkita.local',
                    'booking_date' => now()->addDay()->toDateString(),
                    'start_time' => '13:00:00',
                    'end_time' => '16:00:00',
                    'duration_hours' => 3,
                    'participants_count' => 10,
                    'total_price' => $bromo->hourly_rate * 3,
                    'status' => Booking::STATUS_CONFIRMED,
                    'notes' => 'Review arsitektur CI/CD dan Docker',
                ]
            );
        }
    }
}
