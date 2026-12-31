<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('reminders:generate')->dailyAt('07:00')->timezone('Asia/Tokyo');
Schedule::command('demo:purge')->hourly();
Schedule::command('cache:purge-expired')->hourly();
