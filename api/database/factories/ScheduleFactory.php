<?php

namespace Database\Factories;

use App\Enums\ScheduleType;
use App\Models\Application;
use App\Models\Schedule;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Schedule>
 */
class ScheduleFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'application_id' => Application::factory(),
            'type' => ScheduleType::Interview,
            'title' => '面接',
            'scheduled_at' => now()->addDay(),
        ];
    }
}
