<?php

namespace App\Http\Requests;

use Illuminate\Auth\Access\Response;
use Illuminate\Foundation\Http\FormRequest;

class RegisterRequest extends FormRequest
{
    // 入力の検証より先に判定されるため、無効なときは入力内容に関係なく403になる。
    public function authorize(): Response
    {
        return config('app.registration_enabled')
            ? Response::allow()
            : Response::deny('現在、新規登録は受け付けていません。');
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return self::fieldRules();
    }

    /**
     * 利用者を作るコマンドでも同じ規則を使う。
     *
     * @return array<string, list<string>>
     */
    public static function fieldRules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users'],
            // 半角の英数字と記号だけにする。1文字1バイトなので、bcrypt が見る72バイトを超えない。
            'password' => ['required', 'string', 'min:8', 'max:50', 'regex:/\A[\x21-\x7E]+\z/'],
        ];
    }
}
