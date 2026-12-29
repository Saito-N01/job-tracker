<?php

use App\Enums\ClosedReason;
use App\Enums\Status;
use App\Models\Application;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
    $this->ids = Application::factory()->for($this->user)->count(5)->create()->pluck('id')->all();
});

/** @param  list<int>  $ids */
function compare(array $ids)
{
    return test()->getJson('/api/applications/compare?ids='.implode(',', $ids));
}

it('2〜4件を、指定した順で返す', function (array $positions) {
    $ids = array_map(fn (int $position) => $this->ids[$position], $positions);

    expect(compare($ids)->assertOk()->json('data.*.id'))->toBe($ids);
})->with([
    '2件' => [[2, 0]],
    '3件' => [[1, 4, 0]],
    '4件' => [[3, 0, 4, 1]],
]);

it('比較に使う求人の項目を返し、終了した応募も比べられる', function () {
    $closed = Application::factory()->for($this->user)->status(Status::Closed, ClosedReason::Rejected)->create([
        'company_name' => '青空システム', 'salary_min' => 400, 'salary_max' => 600, 'annual_holidays' => 125,
    ]);

    compare([$closed->id, $this->ids[0]])->assertOk()
        ->assertJsonPath('data.0.company_name', '青空システム')
        ->assertJsonPath('data.0.salary_min', 400)
        ->assertJsonPath('data.0.salary_max', 600)
        ->assertJsonPath('data.0.annual_holidays', 125)
        ->assertJsonPath('data.0.status', 'closed')
        // 未入力の項目も、画面で「-」を出せるよう null で返す。
        ->assertJsonPath('data.1.salary_min', null);
});

it('件数や形が正しくなければ422を返す', function (string $query) {
    $this->getJson('/api/applications/compare'.$query)
        ->assertUnprocessable()
        ->assertJsonPath('errors.ids', ['比較する応募先を2〜4件選んでください。']);
})->with([
    '指定なし' => '',
    '空' => '?ids=',
    '1件' => '?ids=1',
    '5件' => '?ids=1,2,3,4,5',
    '数値でない' => '?ids=1,abc',
    '小数' => '?ids=1,2.5',
    '負の数' => '?ids=1,-2',
    '0' => '?ids=1,0',
    '間が空' => '?ids=1,,2',
    '末尾のカンマ' => '?ids=1,2,',
    '桁が多すぎる' => '?ids=1,99999999999999999999',
    '配列' => '?ids[]=1&ids[]=2',
]);

it('同じ応募先を2回指定すると422を返す', function () {
    compare([$this->ids[0], $this->ids[1], $this->ids[0]])
        ->assertUnprocessable()
        ->assertJsonPath('errors.ids', ['同じ応募先は1回だけ選んでください。']);
});

it('他人の応募か存在しない応募が混ざれば、全体を同じ404にする', function (string $case) {
    $id = $case === 'other' ? Application::factory()->create()->id : 999999;

    compare([$this->ids[0], $id])->assertNotFound()->assertExactJson(['message' => '見つかりませんでした。']);
})->with(['他人の応募' => 'other', '存在しない応募' => 'missing']);

it('比べる件数が増えてもSQLの回数は変わらない', function () {
    $count = function (int $size) {
        DB::flushQueryLog();
        DB::enableQueryLog();
        compare(array_slice($this->ids, 0, $size))->assertOk();

        return count(DB::getQueryLog());
    };

    expect($count(4))->toBe($count(2));
});

it('未ログインなら401を返す', function () {
    auth()->logout();

    compare($this->ids)->assertUnauthorized();
});
