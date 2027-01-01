<?php

namespace App\Services;

use App\Exceptions\JobPostingException;
use App\Models\User;
use Closure;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;

/**
 * 読み取りの回数と、同時に動かす数を抑える。
 * 1回ごとに料金がかかり、終わるまで PHP の処理枠(全部で5つ)を1つ使い続けるため。
 */
class JobPostingQuota
{
    private const CONCURRENT = 2;

    /** Claude を待つ上限(45秒)より長くする。短いと、処理中に枠が空いてしまう。 */
    private const SLOT_SECONDS = 60;

    private const DEMO_USER_MAX = 3;

    private const DEMO_DAILY_MAX = 20;

    private const USER_DAILY_MAX = 30;

    /** 日付はキーに入れて区切る。残す時間は、1日と、デモの寿命(24時間)より長ければよい。 */
    private const KEEP_SECONDS = 25 * 60 * 60;

    /**
     * @template T
     *
     * @param  Closure(): T  $read
     * @return T
     *
     * @throws JobPostingException
     */
    public function run(User $user, Closure $read): mixed
    {
        return Cache::funnel('job-posting')
            ->limit(self::CONCURRENT)
            ->releaseAfter(self::SLOT_SECONDS)
            ->block(0)
            ->then(function () use ($user, $read) {
                $this->count($user);

                return $read();
            }, fn () => throw JobPostingException::busy());
    }

    /** 読み取りの前に数える。失敗しても料金がかかることがあるため、後から戻さない。 */
    private function count(User $user): void
    {
        $limits = $this->limits($user);

        try {
            // 確かめてから数えるまでの間に、ほかの読み取りが入らないようにする。
            Cache::lock('job-posting:quota', 5)->block(3, function () use ($limits) {
                // 全部を確かめてから数える。片方だけ数えると、断った分まで回数が減る。
                foreach ($limits as [$key, $max, $message]) {
                    if (RateLimiter::tooManyAttempts($key, $max)) {
                        throw JobPostingException::quota($message);
                    }
                }
                foreach ($limits as [$key]) {
                    RateLimiter::hit($key, self::KEEP_SECONDS);
                }
            });
        } catch (LockTimeoutException) {
            throw JobPostingException::busy();
        }
    }

    /** @return list<array{string, int, string}> キー、上限、断るときの文 */
    private function limits(User $user): array
    {
        $today = now('Asia/Tokyo')->toDateString();

        if ($user->demo_expires_at === null) {
            return [[
                "job-posting:user:{$user->id}:{$today}",
                self::USER_DAILY_MAX,
                '今日の読み取りは30回の上限に達しました。下の欄に入力して登録できます。',
            ]];
        }

        return [
            [
                "job-posting:demo-user:{$user->id}",
                self::DEMO_USER_MAX,
                'デモで読み取れるのは3回までです。下の欄に入力して登録できます。',
            ],
            [
                "job-posting:demo:{$today}",
                self::DEMO_DAILY_MAX,
                '今日のデモでの読み取りは上限に達しました。下の欄に入力して登録できます。',
            ],
        ];
    }
}
