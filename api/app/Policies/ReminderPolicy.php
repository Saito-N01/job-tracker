<?php

namespace App\Policies;

use App\Models\Reminder;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class ReminderPolicy
{
    public function manage(User $user, Reminder $reminder): Response
    {
        return $reminder->user_id === $user->id
            ? Response::allow()
            : Response::denyAsNotFound();
    }
}
