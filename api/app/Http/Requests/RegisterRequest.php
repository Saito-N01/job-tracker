<?php

namespace App\Http\Requests;

use Closure;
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

    /** @return array<string, list<string|Closure>> */
    public function rules(): array
    {
        return self::fieldRules();
    }

    /**
     * 利用者を作るコマンドでも同じ規則を使う。
     *
     * @return array<string, list<string|Closure>>
     */
    public static function fieldRules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users'],
            'password' => ['required', 'string', 'min:8', 'max:25', self::withinBcryptLimit(...)],
        ];
    }

    /**
     * bcrypt は先頭の72バイトしか見ない。全角は1文字3バイト以上あり、25文字以内でも超えるため、別に確かめる。
     */
    private static function withinBcryptLimit(string $attribute, mixed $value, Closure $fail): void
    {
        if (is_string($value) && strlen($value) > 72) {
            $fail(':attributeが長すぎます。全角文字を減らしてください。');
        }
    }
}
