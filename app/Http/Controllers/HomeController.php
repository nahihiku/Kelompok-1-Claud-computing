<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\Room;
use Illuminate\Contracts\View\View;

class HomeController extends Controller
{
    public function __invoke(): View
    {
        $rooms = Room::query()
            ->where('is_active', true)
            ->orderBy('code')
            ->get();

        $activeBookingsCount = Booking::query()
            ->where('status', Booking::STATUS_CONFIRMED)
            ->count();

        $appVersion = (string) config('app.version', 'dev');

        return view('home', [
            'appVersion' => $appVersion,
            'initialState' => [
                'appVersion' => $appVersion,
                'activeBookingsCount' => $activeBookingsCount,
                'rooms' => $rooms,
            ],
        ]);
    }
}
