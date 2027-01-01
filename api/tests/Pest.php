<?php

use Anthropic\Client;
use App\Support\Claude;
use Carbon\CarbonImmutable;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Middleware;
use GuzzleHttp\Psr7\Response;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/*
|--------------------------------------------------------------------------
| Test Case
|--------------------------------------------------------------------------
|
| The closure you provide to your test functions is always bound to a specific PHPUnit test
| case class. By default, that class is "PHPUnit\Framework\TestCase". Of course, you may
| need to change it using the "pest()" function to bind different classes or traits.
|
*/

pest()->extend(TestCase::class)
 // ->use(RefreshDatabase::class)
    ->in('Feature');

/*
|--------------------------------------------------------------------------
| Expectations
|--------------------------------------------------------------------------
|
| When you're writing tests, you often need to check that values meet certain conditions. The
| "expect()" function gives you access to a set of "expectations" methods that you can use
| to assert different things. Of course, you may extend the Expectation API at any time.
|
*/

expect()->extend('toBeOne', function () {
    return $this->toBe(1);
});

/*
|--------------------------------------------------------------------------
| Functions
|--------------------------------------------------------------------------
|
| While Pest is very powerful out-of-the-box, you may have some testing code specific to your
| project that you don't want to repeat in every file. Here you can also expose helpers as
| global functions to help you to reduce the number of lines of code in your test files.
|
*/

function something()
{
    // ..
}

/** 日本時間で書いた日時をUTCにする。 */
function jst(string $time): CarbonImmutable
{
    return CarbonImmutable::parse($time, 'Asia/Tokyo')->utc();
}

/**
 * Claude への通信を、決めた応答に差し替える。返す記録に、送った内容が順に入る。
 *
 * @return ArrayObject<int, array<string, mixed>>
 */
function fakeClaude(Response|Throwable ...$replies): ArrayObject
{
    $sent = new ArrayObject;
    $handler = HandlerStack::create(new MockHandler($replies));
    $handler->push(Middleware::history($sent));

    config(['services.anthropic.key' => 'test-key']);
    app()->instance(Client::class, Claude::client('test-key', $handler));

    return $sent;
}

/** Claude の応答。$output が配列なら JSON にし、null なら文字の部品を入れない。 */
function claudeReply(array|string|null $output, string $stopReason = 'end_turn'): Response
{
    $text = is_array($output) ? json_encode($output) : $output;
    $content = [['type' => 'thinking', 'thinking' => '', 'signature' => 'x']];

    return new Response(200, ['Content-Type' => 'application/json', 'request-id' => 'req_1'], json_encode([
        'id' => 'msg_1',
        'type' => 'message',
        'role' => 'assistant',
        'model' => 'claude-haiku-5-5',
        'content' => $text === null ? $content : [...$content, ['type' => 'text', 'text' => $text]],
        'stop_reason' => $stopReason,
        'stop_sequence' => null,
        'usage' => ['input_tokens' => 1200, 'output_tokens' => 300],
    ]));
}
