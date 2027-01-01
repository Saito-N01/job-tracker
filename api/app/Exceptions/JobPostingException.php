<?php

namespace App\Exceptions;

use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpKernel\Exception\HttpException;

/** 求人ページを読み取れない。理由は、画面にそのまま出す。 */
class JobPostingException extends HttpException
{
    public static function unavailable(): self
    {
        return new self(503, '文章を読み取れませんでした。もう一度試すか、下の欄に入力してください。');
    }

    public static function notConfigured(): self
    {
        return new self(503, '今は読み取りを使えません。下の欄に入力してください。');
    }

    public static function busy(): self
    {
        return new self(503, 'ほかの読み取りで混み合っています。少し待って、もう一度試してください。');
    }

    public static function quota(string $message): self
    {
        return new self(429, $message);
    }

    public function render(): JsonResponse
    {
        // 画面は 429 と 500番台の message を共通の文に置き換えるため、見せてよい文だと別の名前で伝える。
        return response()->json(
            ['message' => $this->getMessage(), 'user_message' => $this->getMessage()],
            $this->getStatusCode(),
        );
    }
}
