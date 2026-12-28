<?php

namespace App\Services;

use App\Enums\Status;
use App\Models\Application;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class StatusService
{
    /**
     * 応募先と登録の履歴を作る。どちらかに失敗したら両方とも残さない。
     *
     * @param  array<string, mixed>  $attributes
     */
    public function create(User $user, array $attributes, Status $initial): Application
    {
        return DB::transaction(function () use ($user, $attributes, $initial) {
            $application = $user->applications()->make($attributes);
            $application->status = $initial;
            $application->save();

            $application->histories()->create([
                'to_status' => $initial,
                'changed_at' => now(),
            ]);

            return $application;
        });
    }
}
