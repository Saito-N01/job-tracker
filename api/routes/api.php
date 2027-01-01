<?php

use App\Http\Controllers\ApplicationController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CalendarFeedController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\JobPostingController;
use App\Http\Controllers\ReminderController;
use App\Http\Controllers\ScheduleController;
use App\Http\Controllers\StatsController;
use App\Http\Controllers\TransitionController;
use App\Http\Middleware\RequireSession;
use Illuminate\Support\Facades\Route;

Route::get('/health', function () {
    return ['status' => 'ok'];
});

Route::get('/config', function () {
    return [
        'registration_enabled' => config('app.registration_enabled'),
        'job_posting_import_enabled' => filled(config('services.anthropic.key')),
    ];
});

Route::middleware(RequireSession::class)->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:register');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:login');
    Route::post('/demo-login', [AuthController::class, 'demoLogin'])->middleware('throttle:demo-login');
});

// 外部のカレンダーが読むため、ログインではなくURLの文字列で確かめる。
Route::get('/calendar/{token}.ics', [CalendarFeedController::class, 'calendar'])
    ->where('token', '[A-Za-z0-9]{48}');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::get('/user', [AuthController::class, 'user']);

    Route::get('/home', HomeController::class);
    Route::get('/stats', StatsController::class);

    Route::get('/applications', [ApplicationController::class, 'index']);
    Route::post('/applications', [ApplicationController::class, 'store']);
    Route::get('/applications/compare', [ApplicationController::class, 'compare']);

    // 入力の検証より先に持ち主を確かめ、他人の応募には常に404を返す。
    Route::middleware('can:manage,application')->whereNumber('application')->group(function () {
        Route::get('/applications/{application}', [ApplicationController::class, 'show']);
        Route::patch('/applications/{application}', [ApplicationController::class, 'update']);
        Route::delete('/applications/{application}', [ApplicationController::class, 'destroy']);
        Route::post('/applications/{application}/transitions', [TransitionController::class, 'store']);
        Route::post('/applications/{application}/undo', [TransitionController::class, 'undo']);
        Route::post('/applications/{application}/schedules', [ScheduleController::class, 'store']);
    });

    Route::middleware('can:manage,schedule')->whereNumber('schedule')->group(function () {
        Route::patch('/schedules/{schedule}', [ScheduleController::class, 'update']);
        Route::delete('/schedules/{schedule}', [ScheduleController::class, 'destroy']);
    });

    Route::post('/job-postings/extract', [JobPostingController::class, 'extract']);

    Route::get('/calendar-feed', [CalendarFeedController::class, 'show']);
    Route::post('/calendar-feed', [CalendarFeedController::class, 'store']);
    Route::delete('/calendar-feed', [CalendarFeedController::class, 'destroy']);

    Route::get('/reminders', [ReminderController::class, 'index']);
    Route::post('/reminders/{reminder}/read', [ReminderController::class, 'read'])
        ->whereNumber('reminder')
        ->can('manage', 'reminder');
});
