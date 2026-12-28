<?php

namespace App\Policies;

use App\Models\Application;
use App\Models\User;
use Illuminate\Auth\Access\Response;

class ApplicationPolicy
{
    // 閲覧、編集、削除のどれも、できるのは持ち主だけ。他人には存在も知らせない。
    public function manage(User $user, Application $application): Response
    {
        return $application->user_id === $user->id
            ? Response::allow()
            : Response::denyAsNotFound();
    }
}
