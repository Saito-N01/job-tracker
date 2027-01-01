<?php

use App\Exceptions\JobPostingException;
use App\Services\JobPostingReader;
use App\Support\JobPostingValues;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Psr7\Request;
use GuzzleHttp\Psr7\Response;
use Illuminate\Log\Events\MessageLogged;
use Illuminate\Support\Facades\Event;

function readPosting(string $text = '求人の文章'): array
{
    return app(JobPostingReader::class)->read($text);
}

function claudeError(int $status, string $message = 'x'): Response
{
    return new Response($status, ['Content-Type' => 'application/json', 'request-id' => 'req_1'], json_encode([
        'type' => 'error', 'error' => ['type' => 'some_error', 'message' => $message],
    ]));
}

/** 記録された内容を、すべて1つの文字列にする。 */
function captureLogs(): ArrayObject
{
    $logs = new ArrayObject;
    Event::listen(MessageLogged::class, fn (MessageLogged $log) => $logs->append(
        $log->level.' '.$log->message.' '.print_r($log->context, true),
    ));

    return $logs;
}

it('文章と設定を1回だけ送り、検査した値を返す', function () {
    $sent = fakeClaude(claudeReply(['company_name' => '青空', 'annual_holidays' => 999]));

    expect(readPosting('青空の求人'))
        ->toBe([...array_fill_keys(JobPostingValues::FIELDS, null), 'company_name' => '青空']);

    expect($sent)->toHaveCount(1);
    $body = json_decode($sent[0]['request']->getBody(), true);
    $schema = $body['output_config']['format']['schema'];
    expect($body['model'])->toBe('claude-haiku-5-5')
        ->and($body['max_tokens'])->toBe(4000)
        ->and($body['output_config']['effort'])->toBe('low')
        ->and($schema['required'])->toBe(JobPostingValues::FIELDS)
        ->and(array_keys($schema['properties']))->toBe(JobPostingValues::FIELDS)
        ->and($schema['properties']['work_style']['anyOf'][0]['enum'])->toBe(['onsite', 'hybrid', 'remote'])
        ->and($body['messages'])->toHaveCount(1)
        ->and($body['messages'][0]['content'])->toContain('青空の求人')
        ->and($body['system'])->not->toContain('青空の求人')
        ->and($body)->not->toHaveKey('tools');
    expect($sent[0]['options']['timeout'])->toEqual(45);
});

it('設定でモデルを変えられる', function () {
    $sent = fakeClaude(claudeReply([]));
    config(['services.anthropic.model' => 'another-model']);

    readPosting();

    expect(json_decode($sent[0]['request']->getBody(), true)['model'])->toBe('another-model');
});

it('使えない応答は503にし、送り直さない', function (Response|Throwable $reply) {
    $sent = fakeClaude($reply, claudeReply([]));

    expect(fn () => readPosting())->toThrow(function (JobPostingException $e) {
        expect($e->getStatusCode())->toBe(503)->and($e->getPrevious())->toBeNull();
    });
    expect($sent)->toHaveCount(1);
})->with([
    '拒否' => fn () => claudeReply(null, 'refusal'),
    '出力の上限。JSONとしては正しい' => fn () => claudeReply(['company_name' => '青'], 'max_tokens'),
    '知らない止まり方' => fn () => claudeReply([], 'something_new'),
    '途中で切れたJSON' => fn () => claudeReply('{"company_name":"青'),
    'JSONだが、項目の形でない' => fn () => claudeReply('"青空"'),
    '文字の部品がない' => fn () => claudeReply(null),
    'HTTP 400' => fn () => claudeError(400),
    'HTTP 401' => fn () => claudeError(401),
    'HTTP 429' => fn () => claudeError(429),
    'HTTP 529' => fn () => claudeError(529),
    'JSONでない200' => fn () => new Response(200, ['Content-Type' => 'text/html'], '<html>'),
    '壊れた200' => fn () => new Response(200, ['Content-Type' => 'application/json'], '{x'),
    '時間切れ' => fn () => new ConnectException('timed out', new Request('POST', '/')),
]);

it('失敗しても、文章とAPIキーをログに残さない', function (Response $reply) {
    $logs = captureLogs();
    fakeClaude($reply);

    expect(fn () => readPosting('ひみつの求人'))->toThrow(JobPostingException::class);

    $all = implode("\n", (array) $logs);
    expect($logs)->toHaveCount(1);
    expect($all)->not->toContain('ひみつ')->not->toContain('test-key')->toContain('req_1');
})->with([
    'エラーの文に、送った文章が入っている' => fn () => claudeError(400, 'bad: ひみつの求人'),
    '途中で切れた応答に、文章の一部が入っている' => fn () => claudeReply('{"company_name":"ひみつ'),
    '出力の上限' => fn () => claudeReply('{"company_name":"ひみつ', 'max_tokens'),
]);

it('HTTPの状態と、止まった理由を記録する', function () {
    $logs = captureLogs();
    fakeClaude(claudeError(529), claudeReply(null, 'refusal'));

    foreach ([1, 2] as $_) {
        expect(fn () => readPosting())->toThrow(JobPostingException::class);
    }

    expect($logs[0])->toContain('529')->and($logs[1])->toContain('refusal');
});

it('成功したら、費用と時間が分かる値だけを記録する', function () {
    $logs = captureLogs();
    fakeClaude(claudeReply(['company_name' => 'ひみつ']));

    readPosting('ひみつの求人');

    expect($logs)->toHaveCount(1);
    expect($logs[0])->toContain('claude-haiku-5-5')->toContain('1200')->toContain('300')
        ->toContain('[ms]')->toContain('req_1')->not->toContain('ひみつ');
});

it('理由を、画面にそのまま出す形で返す', function () {
    $response = JobPostingException::unavailable()->render();

    expect($response->getStatusCode())->toBe(503)
        ->and($response->getData(true)['user_message'])
        ->toBe('文章を読み取れませんでした。もう一度試すか、下の欄に入力してください。');
});

it('テストでは、本物のAPIキーを使わない', function () {
    expect(config('services.anthropic.key'))->toBeEmpty();
});
