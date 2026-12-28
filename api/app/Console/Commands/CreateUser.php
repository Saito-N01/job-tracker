<?php

namespace App\Console\Commands;

use App\Http\Requests\RegisterRequest;
use App\Models\User;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;

#[Signature('user:create {email : メールアドレス} {name : 名前}')]
#[Description('利用者を作る（新規登録が無効でも使える）')]
class CreateUser extends Command
{
    public function handle(): int
    {
        // 引数にするとシェルの履歴に残るため、パスワードは入力してもらう。
        $validator = Validator::make([
            'name' => $this->argument('name'),
            'email' => $this->argument('email'),
            'password' => $this->secret('パスワード'),
        ], RegisterRequest::fieldRules());

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $message) {
                $this->error($message);
            }

            return self::FAILURE;
        }

        User::create($validator->validated());
        $this->info('利用者を作りました。');

        return self::SUCCESS;
    }
}
