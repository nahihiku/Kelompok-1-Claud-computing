<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Room;
use Illuminate\Http\JsonResponse;

class RoomController extends Controller
{
    public function index(): JsonResponse
    {
        $rooms = Room::query()
            ->where('is_active', true)
            ->orderBy('code')
            ->get();

        return response()->json([
            'data' => $rooms,
        ], 200);
    }

    public function show(Room $room): JsonResponse
    {
        return response()->json([
            'data' => $room,
        ], 200);
    }
}
