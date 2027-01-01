<?php

use App\Exceptions\JobPostingException;
use App\Models\Application;
use App\Models\User;
use App\Services\JobPostingQuota;
use App\Support\JobPostingValues;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;

uses(RefreshDatabase::class);

const DEMO_USER_LIMIT = 'デモで読み取れるのは3回までです。下の欄に入力して登録できます。';
const DEMO_TOTAL_LIMIT = '今日のデモでの読み取りは上限に達しました。下の欄に入力して登録できます。';
const USER_LIMIT = '今日の読み取りは30回の上限に達しました。下の欄に入力して登録できます。';
const BUSY = 'ほかの読み取りで混み合っています。少し待って、もう一度試してください。';
const NOT_READY = '今は読み取りを使えません。下の欄に入力してください。';

beforeEach(function () {
    $this->travelTo(jst('2027-01-05 10:00'));
    $this->user = User::factory()->create();
});

function demoUser(): User
{
    return User::factory()->create(['demo_expires_at' => now()->addDay()]);
}

function sendPosting(User $user, mixed $text = '求人の文章'): TestResponse
{
    return test()->actingAs($user)->postJson('/api/job-postings/extract', ['text' => $text]);
}

/** 成功する応答を、必要な数だけ用意する。 */
function claudeReplies(int $count): ArrayObject
{
    return fakeClaude(...array_map(fn () => claudeReply(['company_name' => '青空']), range(1, $count)));
}

it('読み取った値を返し、応募先は増やさない', function () {
    $sent = claudeReplies(1);

    $response = sendPosting($this->user, '青空の求人')->assertOk()->assertExactJson([
        'data' => [...array_fill_keys(JobPostingValues::FIELDS, null), 'company_name' => '青空'],
    ]);

    expect($response->headers->get('Cache-Control'))->toContain('no-store')
        ->and((string) $sent[0]['request']->getBody())->toContain('job_posting')
        ->and(Application::count())->toBe(0);
});

it('未ログインなら401を返し、送らない', function () {
    $sent = claudeReplies(1);

    $this->postJson('/api/job-postings/extract', ['text' => '求人'])->assertUnauthorized();

    expect($sent)->toHaveCount(0);
});

it('文章の誤りは422で断り、回数を使わない', function () {
    $demo = demoUser();
    $sent = claudeReplies(3);

    foreach (['', "  \n", null, ['配列'], str_repeat('あ', 20001)] as $text) {
        sendPosting($demo, $text)->assertUnprocessable()->assertJsonValidationErrors('text');
    }
    expect($sent)->toHaveCount(0);
    expect(sendPosting($demo, str_repeat('あ', 20001))->json('errors.text.0'))->toContain('文章')->toContain('20000');

    foreach ([1, 2, 3] as $_) {
        sendPosting($demo, str_repeat('あ', 20000))->assertOk();
    }
});

it('デモは1人3回まで。日付が変わっても戻らない', function () {
    $demo = demoUser();
    $sent = claudeReplies(4);

    foreach ([1, 2, 3] as $_) {
        sendPosting($demo)->assertOk();
    }
    sendPosting($demo)->assertTooManyRequests()->assertJsonPath('user_message', DEMO_USER_LIMIT);
    $this->travelTo(jst('2027-01-06 09:59'));
    sendPosting($demo)->assertTooManyRequests();
    expect($sent)->toHaveCount(3);

    sendPosting(demoUser())->assertOk();
});

it('デモ全体では1日20回まで。日本時間の0時に戻る', function () {
    $this->travelTo(jst('2027-01-05 23:59'));
    $demos = collect(range(1, 7))->map(fn () => demoUser());
    $sent = claudeReplies(24);

    foreach (range(0, 19) as $i) {
        sendPosting($demos[intdiv($i, 3)])->assertOk();
    }
    sendPosting($demos[6])->assertTooManyRequests()->assertJsonPath('user_message', DEMO_TOTAL_LIMIT);
    expect($sent)->toHaveCount(20);

    sendPosting($this->user)->assertOk();

    // 全体の上限で断られた分は、本人の3回から引かれていない(すでに2回使っているので、残りは1回)。
    $this->travelTo(jst('2027-01-06 00:00'));
    sendPosting($demos[6])->assertOk();
    sendPosting($demos[6])->assertTooManyRequests()->assertJsonPath('user_message', DEMO_USER_LIMIT);
});

it('本人の上限で断った分は、デモ全体の回数に入れない', function () {
    $demo = demoUser();
    claudeReplies(20);

    foreach (range(1, 10) as $_) {
        sendPosting($demo);
    }
    foreach (range(1, 17) as $i) {
        sendPosting($i % 3 === 1 ? $other = demoUser() : $other)->assertOk();
    }
});

it('普通の利用者は1日30回まで。ほかの人の分は数えない', function () {
    $sent = claudeReplies(32);

    foreach (range(1, 30) as $_) {
        sendPosting($this->user)->assertOk();
    }
    sendPosting($this->user)->assertTooManyRequests()->assertJsonPath('user_message', USER_LIMIT);
    expect($sent)->toHaveCount(30);

    sendPosting(User::factory()->create())->assertOk();
    $this->travelTo(jst('2027-01-06 00:00'));
    sendPosting($this->user)->assertOk();
});

it('Claude の失敗も、費用がかかることがあるため1回に数える', function () {
    $demo = demoUser();
    fakeClaude(claudeReply(null, 'refusal'), claudeReply(null, 'refusal'), claudeReply(null, 'refusal'));

    foreach ([1, 2, 3] as $_) {
        sendPosting($demo)->assertServiceUnavailable()
            ->assertJsonPath('user_message', '文章を読み取れませんでした。もう一度試すか、下の欄に入力してください。');
    }
    sendPosting($demo)->assertTooManyRequests();
});

it('同時に読み取れるのは2件まで。断った分は数えず、終われば枠が空く', function () {
    $demo = demoUser();
    $quota = app(JobPostingQuota::class);
    claudeReplies(1);

    $quota->run($demo, fn () => $quota->run($demo, function () use ($demo) {
        sendPosting($demo)->assertServiceUnavailable()->assertJsonPath('user_message', BUSY);
        sendPosting($this->user)->assertServiceUnavailable();
    }));

    sendPosting($demo)->assertOk();
    sendPosting($demo)->assertTooManyRequests();
});

it('読み取りに失敗しても、枠が空く', function () {
    $quota = app(JobPostingQuota::class);

    foreach ([1, 2, 3] as $_) {
        expect(fn () => $quota->run($this->user, fn () => throw JobPostingException::unavailable()))
            ->toThrow(JobPostingException::class, '読み取れませんでした');
    }

    expect($quota->run($this->user, fn () => 'ok'))->toBe('ok');
});

it('枠は、Claude を待つ45秒の間は空かず、処理が異常終了しても60秒で空く', function () {
    $quota = app(JobPostingQuota::class);
    $try = fn () => $quota->run($this->user, fn () => 'ok');

    // 枠を返さないまま時間を進め、止まった処理が残っている状態にする。
    $quota->run($this->user, fn () => $quota->run($this->user, function () use ($try) {
        $this->travel(46)->seconds();
        expect($try)->toThrow(JobPostingException::class, BUSY);
        $this->travel(15)->seconds();
        expect($try())->toBe('ok');
    }));
});

it('APIキーがなければ、使えないと伝えて何も送らない', function () {
    $this->getJson('/api/config')->assertJsonPath('job_posting_import_enabled', false);

    $demo = demoUser();
    $sent = claudeReplies(3);
    config(['services.anthropic.key' => '']);
    foreach (range(1, 4) as $_) {
        sendPosting($demo)->assertServiceUnavailable()->assertJsonPath('user_message', NOT_READY);
    }
    expect($sent)->toHaveCount(0);

    config(['services.anthropic.key' => 'test-key']);
    $this->getJson('/api/config')->assertJsonPath('job_posting_import_enabled', true)->assertDontSee('test-key');
    sendPosting($demo)->assertOk();
});
