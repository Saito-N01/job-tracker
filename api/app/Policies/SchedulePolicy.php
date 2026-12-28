<?php

namespace App\Policies;

use App\Models\Schedule;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class SchedulePolicy
{
    // 予定の持ち主は、その予定が付いている応募の持ち主。
    public function manage(User $user, Schedule $schedule): Response
    {
        return $schedule->application->user_id === $user->id
            ? Response::allow()
            : Response::denyAsNotFound();
    }
}
