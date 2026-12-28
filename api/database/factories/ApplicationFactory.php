<?php

namespace Database\Factories;

use App\Enums\ClosedReason;
use App\Enums\Status;
use App\Models\Application;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Application>
 */
class ApplicationFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'company_name' => fake()->company(),
            'position' => 'バックエンドエンジニア',
            'status' => Status::Screening,
        ];
    }

    public function status(Status $status, ?ClosedReason $reason = null): static
    {
        return $this->state(['status' => $status, 'closed_reason' => $reason]);
    }

    /** 実際の登録と同じく履歴も作る。検討中以外は、書類選考から始まったことにする。 */
    public function configure(): static
    {
        return $this->afterCreating(function (Application $application) {
            $initial = $application->status === Status::Considering ? Status::Considering : Status::Screening;
            $application->histories()->create(['to_status' => $initial, 'changed_at' => now()]);

            if ($application->status !== $initial) {
                $application->histories()->create([
                    'from_status' => $initial,
                    'to_status' => $application->status,
                    'closed_reason' => $application->closed_reason,
                    'changed_at' => now(),
                ]);
            }
        });
    }
}
