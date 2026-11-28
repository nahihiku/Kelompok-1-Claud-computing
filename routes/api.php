<?php

use App\Http\Controllers\Api\RoomController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| RuangKita REST API Routes (K10)
|--------------------------------------------------------------------------
| Setup awal menyediakan endpoint dasar daftar & detail ruang.
| Fitur lengkap (CRUD ruang, cek ketersediaan, booking, pembatalan,
| dan kalender pemakaian) dikerjakan per branch melalui Pull Request.
*/

Route::get('/rooms', [RoomController::class, 'index'])->name('api.rooms.index');
Route::get('/rooms/{room}', [RoomController::class, 'show'])->name('api.rooms.show');

// TODO (PR Backend - CRUD Ruang):
// Route::post('/rooms', [RoomController::class, 'store']);
// Route::put('/rooms/{room}', [RoomController::class, 'update']);
// Route::delete('/rooms/{room}', [RoomController::class, 'destroy']);

// TODO (PR Backend - Availability & Calendar):
// Route::get('/rooms/{room}/availability', [AvailabilityController::class, 'show']);
// Route::get('/calendar', [CalendarController::class, 'index']);

// TODO (PR Backend - Booking & Cancellation):
// Route::get('/bookings', [BookingController::class, 'index']);
// Route::post('/bookings', [BookingController::class, 'store']);
// Route::post('/bookings/{booking}/cancel', [BookingController::class, 'cancel']);
