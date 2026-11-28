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

        return view('home', [
            'rooms' => $rooms,
            'activeBookingsCount' => $activeBookingsCount,
            'appVersion' => config('app.version', 'dev'),
        ]);
    }
}
