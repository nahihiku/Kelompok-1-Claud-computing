<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bookings', function (Blueprint $table) {
            $table->id();
            $table->string('booking_code', 32)->unique();
            $table->foreignId('room_id')->constrained('rooms')->cascadeOnDelete();
            $table->string('booker_name', 120);
            $table->string('booker_email', 150);
            $table->date('booking_date');
            $table->time('start_time');
            $table->time('end_time');
            $table->unsignedTinyInteger('duration_hours');
            $table->unsignedInteger('participants_count');
            $table->unsignedBigInteger('total_price');
            $table->string('status', 20)->default('confirmed');
            $table->timestamp('cancelled_at')->nullable();
            $table->unsignedBigInteger('cancellation_fee')->default(0);
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['room_id', 'booking_date', 'status'], 'idx_bookings_room_date_status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bookings');
    }
};
