<?php

use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

it('期限の切れたキャッシュだけを消す', function () {
    $this->freezeSecond();
    // テストの既定はメモリ上のキャッシュなので、実際に使うDBのものを選ぶ。
    $cache = Cache::store('database');
    $cache->put('期限切れ', 1, 59);
    $cache->put('ちょうど期限', 1, 60);
    $cache->put('有効', 1, 61);
    $cache->forever('期限なし', 1);

    $this->travel(60)->seconds();
    $this->artisan('cache:purge-expired')->expectsOutput('期限の切れたキャッシュを2件消しました。')->assertSuccessful();

    expect(DB::table('cache')->count())->toBe(2)
        ->and($cache->get('有効'))->toBe(1)
        ->and($cache->get('期限なし'))->toBe(1);
});

it('消すものがなくても失敗しない', function () {
    $this->artisan('cache:purge-expired')->expectsOutput('期限の切れたキャッシュを0件消しました。')->assertSuccessful();
});

it('1時間ごとに動く', function (string $time, bool $due) {
    Artisan::call('schedule:list');
    $event = collect(app(Schedule::class)->events())
        ->sole(fn ($event) => str_contains($event->command, 'cache:purge-expired'));

    $this->travelTo($time);
    expect($event->isDue(app()))->toBe($due);
})->with([
    ['2027-01-05 00:00', true],
    ['2027-01-05 13:00', true],
    ['2027-01-05 13:01', false],
]);
