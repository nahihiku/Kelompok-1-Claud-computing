<?php

use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\RoomController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Auth\GoogleAuthController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\Portal\UserBookingController;
use Illuminate\Support\Facades\Route;

// Healthcheck endpoint untuk Docker, Jenkins Smoke Test, dan rollback K10
Route::get('/health', HealthController::class)->name('health');

// Halaman SPA React (Landing Page, Login/Register, Portal User, Dashboard Admin)
Route::get('/', HomeController::class)->name('home');
Route::get('/login', HomeController::class)->name('login');
Route::get('/register', HomeController::class)->name('register');
Route::get('/app', HomeController::class)->name('app');
Route::get('/dashboard', HomeController::class)->name('dashboard');
Route::get('/portal', HomeController::class)->name('portal');

// Autentikasi Session & Google OAuth
Route::prefix('auth')->group(function () {
    Route::get('/me', [AuthController::class, 'me'])->name('auth.me');
    Route::post('/login', [AuthController::class, 'login'])->name('auth.login');
    Route::post('/register', [AuthController::class, 'register'])->name('auth.register');
    Route::post('/logout', [AuthController::class, 'logout'])->name('auth.logout');

    Route::get('/google/redirect', [GoogleAuthController::class, 'redirect'])->name('auth.google.redirect');
    Route::get('/google/callback', [GoogleAuthController::class, 'callback'])->name('auth.google.callback');
});

// Portal Member/User (harus login, hanya akses booking milik sendiri)
Route::middleware('auth')->prefix('my')->group(function () {
    Route::get('/bookings', [UserBookingController::class, 'index'])->name('my.bookings.index');
    Route::post('/bookings', [UserBookingController::class, 'store'])->name('my.bookings.store');
    Route::post('/bookings/{booking}/cancel', [UserBookingController::class, 'cancel'])->name('my.bookings.cancel');
});

// Panel Admin (harus login dengan role admin)
Route::middleware(['auth', 'role:admin'])->prefix('admin')->group(function () {
    Route::post('/rooms', [RoomController::class, 'store'])->name('admin.rooms.store');
    Route::put('/rooms/{room}', [RoomController::class, 'update'])->name('admin.rooms.update');
    Route::delete('/rooms/{room}', [RoomController::class, 'destroy'])->name('admin.rooms.destroy');

    Route::get('/bookings', [BookingController::class, 'index'])->name('admin.bookings.index');
    Route::post('/bookings', [BookingController::class, 'store'])->name('admin.bookings.store');
    Route::post('/bookings/{booking}/cancel', [BookingController::class, 'cancel'])->name('admin.bookings.cancel');
});
