<?php

use App\Http\Controllers\Api\AvailabilityController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\CalendarController;
use App\Http\Controllers\Api\DashboardController;
use App\Http\Controllers\Api\RoomController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| RuangKita REST API Routes (Studi Kasus K10)
|--------------------------------------------------------------------------
*/

// Ringkasan dashboard
Route::get('/dashboard', [DashboardController::class, 'index'])->name('api.dashboard');

// CRUD Ruang Meeting
Route::get('/rooms', [RoomController::class, 'index'])->name('api.rooms.index');
Route::post('/rooms', [RoomController::class, 'store'])->name('api.rooms.store');
Route::get('/rooms/{room}', [RoomController::class, 'show'])->name('api.rooms.show');
Route::put('/rooms/{room}', [RoomController::class, 'update'])->name('api.rooms.update');
Route::patch('/rooms/{room}', [RoomController::class, 'update'])->name('api.rooms.patch');
Route::delete('/rooms/{room}', [RoomController::class, 'destroy'])->name('api.rooms.destroy');

// Cek ketersediaan ruang per tanggal
Route::get('/rooms/{room}/availability', [AvailabilityController::class, 'show'])->name('api.rooms.availability');

// Booking & Pembatalan
Route::get('/bookings', [BookingController::class, 'index'])->name('api.bookings.index');
Route::post('/bookings', [BookingController::class, 'store'])->name('api.bookings.store');
Route::post('/bookings/{booking}/cancel', [BookingController::class, 'cancel'])->name('api.bookings.cancel');

// Kalender pemakaian ruang
Route::get('/calendar', [CalendarController::class, 'index'])->name('api.calendar.index');
