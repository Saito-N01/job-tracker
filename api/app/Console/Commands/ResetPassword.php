<?php

namespace App\Console\Commands;

use App\Http\Requests\RegisterRequest;
use App\Models\User;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;

#[Signature('user:password {email : メールアドレス}')]
#[Description('利用者のパスワードを変える')]
class ResetPassword extends Command
{
    public function handle(): int
    {
        $user = User::firstWhere('email', $this->argument('email'));

        if ($user === null) {
            $this->error('利用者が見つかりません。');

            return self::FAILURE;
        }

        $validator = Validator::make(
            ['password' => $this->secret('新しいパスワード')],
            ['password' => RegisterRequest::fieldRules()['password']],
        );

        if ($validator->fails()) {
            $this->error($validator->errors()->first());

            return self::FAILURE;
        }

        $user->update($validator->validated());
        $this->info('パスワードを変えました。');

        return self::SUCCESS;
    }
}
