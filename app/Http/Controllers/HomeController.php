<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\Room;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;

class HomeController extends Controller
{
    public function __invoke(Request $request): View
    {
        $rooms = Room::query()
            ->where('is_active', true)
            ->orderBy('code')
            ->get();

        $activeBookingsCount = Booking::query()
            ->where('status', Booking::STATUS_CONFIRMED)
            ->count();

        $appVersion = (string) config('app.version', 'dev');
        $user = $request->user();

        $authUser = $user ? [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'avatar' => $user->avatar,
            'has_google' => filled($user->google_id),
        ] : null;

        $googleEnabled = filled(config('services.google.client_id'))
            && filled(config('services.google.client_secret'));

        return view('home', [
            'appVersion' => $appVersion,
            'authUser' => $authUser,
            'initialState' => [
                'appVersion' => $appVersion,
                'activeBookingsCount' => $activeBookingsCount,
                'rooms' => $rooms,
                'authUser' => $authUser,
                'googleEnabled' => $googleEnabled,
                'initialPath' => '/'.$request->path(),
            ],
        ]);
    }
}
