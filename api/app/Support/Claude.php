<?php

namespace App\Support;

use Anthropic\Client;
use GuzzleHttp\Client as HttpClient;
use GuzzleHttp\HandlerStack;

/** Claude API への接続を作る。 */
class Claude
{
    private const TIMEOUT_SECONDS = 45;

    /** @param  ?HandlerStack  $handler  テストで、通信を偽物に差し替えるときに渡す */
    public static function client(#[\SensitiveParameter] string $key, ?HandlerStack $handler = null): Client
    {
        return new Client(
            apiKey: $key,
            openTelemetry: false,
            requestOptions: [
                // SDK の timeout は効かないため、通信する側に設定する。
                'transporter' => new HttpClient(array_filter([
                    'timeout' => self::TIMEOUT_SECONDS,
                    'handler' => $handler,
                ])),
                // 送り直すと、待つ時間と費用が何倍にもなる。
                'maxRetries' => 0,
            ],
        );
    }
}
