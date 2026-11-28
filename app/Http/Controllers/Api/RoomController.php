<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Room;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RoomController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Room::query()
            ->withCount([
                'bookings as confirmed_bookings_count' => fn ($q) => $q->where('status', Booking::STATUS_CONFIRMED),
            ])
            ->orderBy('code');

        if (! $request->boolean('include_inactive')) {
            $query->where('is_active', true);
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%");
            });
        }

        return response()->json([
            'data' => $query->get(),
        ], 200);
    }

    public function show(Room $room): JsonResponse
    {
        $room->loadCount([
            'bookings as confirmed_bookings_count' => fn ($q) => $q->where('status', Booking::STATUS_CONFIRMED),
        ]);

        return response()->json([
            'data' => $room,
        ], 200);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:20', 'unique:rooms,code'],
            'name' => ['required', 'string', 'max:120'],
            'capacity' => ['required', 'integer', 'min:1', 'max:500'],
            'facilities' => ['required', 'array', 'min:1'],
            'facilities.*' => ['required', 'string', 'max:80'],
            'hourly_rate' => ['required', 'integer', 'min:1000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $validated['code'] = strtoupper(trim($validated['code']));
        $validated['facilities'] = array_values(array_filter(array_map('trim', $validated['facilities'])));
        $validated['is_active'] = $validated['is_active'] ?? true;

        $room = Room::create($validated);

        return response()->json([
            'message' => 'Ruang berhasil ditambahkan.',
            'data' => $room,
        ], 201);
    }

    public function update(Request $request, Room $room): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['sometimes', 'required', 'string', 'max:20', Rule::unique('rooms', 'code')->ignore($room->id)],
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'capacity' => ['sometimes', 'required', 'integer', 'min:1', 'max:500'],
            'facilities' => ['sometimes', 'required', 'array', 'min:1'],
            'facilities.*' => ['required', 'string', 'max:80'],
            'hourly_rate' => ['sometimes', 'required', 'integer', 'min:1000'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if (isset($validated['code'])) {
            $validated['code'] = strtoupper(trim($validated['code']));
        }
        if (isset($validated['facilities'])) {
            $validated['facilities'] = array_values(array_filter(array_map('trim', $validated['facilities'])));
        }

        $room->update($validated);

        return response()->json([
            'message' => 'Data ruang berhasil diperbarui.',
            'data' => $room->fresh(),
        ], 200);
    }

    public function destroy(Room $room): JsonResponse
    {
        $name = $room->name;
        $room->delete();

        return response()->json([
            'message' => "Ruang {$name} berhasil dihapus.",
        ], 200);
    }
}
