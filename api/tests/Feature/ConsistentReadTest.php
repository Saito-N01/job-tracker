<?php

use App\Models\Application;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTruncation;
use Illuminate\Support\Facades\DB;

// 別の接続からも見えるよう、RefreshDatabase を使わずに実際に保存し、最後に自分で消す。
uses(DatabaseTruncation::class);

beforeEach(function () {
    config(['database.connections.other' => config('database.connections.'.config('database.default'))]);
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
    $this->ids = Application::factory()->for($this->user)->count(2)->create()->pluck('id')->all();
});

afterEach(function () {
    DB::purge('other');
    User::query()->delete();
});

it('応募を読んだ直後に別の操作で削除されても、読み始めた時点の内容を返す', function (string $path) {
    $path = str_replace('{ids}', implode(',', $this->ids), $path);
    $deleted = 0;
    Application::retrieved(function () use (&$deleted) {
        if ($deleted === 0) {
            $deleted = DB::connection('other')->table('applications')->where('id', $this->ids[0])->delete();
        }
    });

    $ids = $this->getJson($path)->assertOk()->json('data.*.id');

    expect($deleted)->toBe(1)
        ->and($ids)->toEqualCanonicalizing($this->ids)
        ->and(Application::pluck('id')->all())->toBe([$this->ids[1]]);
})->with([
    '比較' => '/api/applications/compare?ids={ids}',
    '一覧' => '/api/applications',
    'かんばん' => '/api/applications?view=board',
]);
