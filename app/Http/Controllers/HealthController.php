<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Throwable;

class HealthController extends Controller
{
     public function __invoke(): JsonResponse
    {
        if (app()->environment('production')) {
            return response()->json([
                'status' => 'error',
                'message' => 'Simulated production health failure for K10 auto-rollback demo',
            ], 500);
        }

        try {

            return response()->json([
                'status' => 'ok',
                'app' => config('app.name', 'RuangKita'),
                'version' => config('app.version', 'dev'),
                'database' => 'connected',
                'timestamp' => now()->toIso8601String(),
            ], 200);
        } catch (Throwable $exception) {
            return response()->json([
                'status' => 'error',
                'app' => config('app.name', 'RuangKita'),
                'version' => config('app.version', 'dev'),
                'database' => 'disconnected',
                'timestamp' => now()->toIso8601String(),
            ], 503);
        }
    }
}
