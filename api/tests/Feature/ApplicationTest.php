<?php

use App\Enums\ClosedReason;
use App\Enums\Status;
use App\Models\Application;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

function applicationInput(array $overrides = []): array
{
    return [
        'company_name' => '青空システム',
        'position' => 'バックエンドエンジニア',
        'status' => 'screening',
        ...$overrides,
    ];
}

describe('登録', function () {
    it('応募先と登録の履歴を作る', function (string $status) {
        $response = $this->postJson('/api/applications', applicationInput(['status' => $status]))
            ->assertCreated()
            ->assertJsonPath('data.company_name', '青空システム')
            ->assertJsonPath('data.status', $status)
            ->assertJsonPath('data.reached_status', $status)
            ->assertJsonPath('data.closed_reason', null)
            ->assertJsonPath('data.next_schedule', null)
            ->assertJsonCount(1, 'data.histories')
            ->assertJsonPath('data.histories.0.from_status', null)
            ->assertJsonPath('data.histories.0.to_status', $status);

        $application = $this->user->applications()->sole();
        expect($response->json('data.id'))->toBe($application->id)
            ->and($response->json('data.latest_history_id'))->toBe($application->histories()->sole()->id);
    })->with(['considering', 'screening']);

    it('会社名、職種、状態がなければ断る', function () {
        $this->postJson('/api/applications')
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['company_name', 'position', 'status']);
    });

    it('検討中と書類選考以外の状態では登録できない', function (string $status) {
        $this->postJson('/api/applications', applicationInput(['status' => $status]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');

        expect(Application::count())->toBe(0);
    })->with(['interviewing', 'offered', 'closed', 'unknown']);

    it('求人の項目をすべて保存する', function () {
        $details = [
            'job_url' => 'https://example.com/jobs/1',
            'source' => '求人サイト',
            'employee_count' => 120,
            'salary_min' => 400,
            'salary_max' => 550,
            'location' => '東京都',
            'work_style' => 'hybrid',
            'employment_type' => 'full_time',
            'annual_holidays' => 125,
            'overtime_hours' => 0,
            'tech_stack' => 'PHP, Laravel',
            'interest_level' => 4,
            'pros' => '自社開発',
            'cons' => '駅から遠い',
            'memo' => 'メモ',
        ];

        $id = $this->postJson('/api/applications', applicationInput($details))->assertCreated()->json('data.id');

        $data = $this->getJson("/api/applications/{$id}")->assertOk()->json('data');
        expect(array_intersect_key($data, $details))->toEqualCanonicalizing($details)
            ->and($data['overtime_hours'])->toBe(0);
    });

    it('空の数値は0ではなくnullで保存する', function (string $field) {
        $this->postJson('/api/applications', applicationInput([$field => '']))
            ->assertCreated()
            ->assertJsonPath("data.{$field}", null);

        $this->assertDatabaseHas('applications', [$field => null]);
    })->with(['employee_count', 'salary_min', 'salary_max', 'annual_holidays', 'overtime_hours', 'interest_level']);

    it('正しくない値を断る', function (string $field, mixed $value) {
        $this->postJson('/api/applications', applicationInput([$field => $value]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors($field);

        expect(Application::count())->toBe(0);
    })->with([
        '志望度が上限超え' => ['interest_level', 6],
        '志望度が0' => ['interest_level', 0],
        '負の年収' => ['salary_min', -1],
        '小数の年収' => ['salary_min', 400.5],
        '円で入力した年収' => ['salary_max', 5000000],
        'DBに入らない従業員数' => ['employee_count', 99999999999],
        '366日を超える休日' => ['annual_holidays', 367],
        '1か月を超える残業' => ['overtime_hours', 745],
        'スクリプトのURL' => ['job_url', 'javascript:alert(1)'],
        'http以外のURL' => ['job_url', 'ftp://example.com/'],
        '決めた値以外の働き方' => ['work_style', 'moon'],
        '決めた値以外の雇用形態' => ['employment_type', 'king'],
        '文字列でない会社名' => ['company_name', ['a']],
    ]);

    it('年収の下限が上限より大きければ断る', function () {
        $this->postJson('/api/applications', applicationInput(['salary_min' => 500, 'salary_max' => 400]))
            ->assertUnprocessable()
            ->assertJsonPath('errors.salary_max', ['年収の上限は、下限以上にしてください。']);

        $this->postJson('/api/applications', applicationInput(['salary_min' => 500, 'salary_max' => 500]))
            ->assertCreated();
    });

    it('文字数の上限まで保存でき、1文字超えると断る', function (string $field, int $max, string $prefix = '') {
        $value = $prefix.str_repeat($prefix === '' ? 'あ' : 'a', $max - mb_strlen($prefix));

        $this->postJson('/api/applications', applicationInput([$field => $value]))
            ->assertCreated()
            ->assertJsonPath("data.{$field}", $value);

        $this->postJson('/api/applications', applicationInput([$field => $value.'a']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors($field);
    })->with([
        ['company_name', 100],
        ['position', 100],
        ['source', 50],
        ['job_url', 2000, 'https://example.com/'],
        ['location', 100],
        ['tech_stack', 5000],
        ['pros', 5000],
        ['cons', 5000],
        ['memo', 5000],
    ]);
});

describe('編集', function () {
    it('送った項目だけを変える', function () {
        $application = Application::factory()->for($this->user)->create(['position' => '開発', 'memo' => '残す']);

        $this->patchJson("/api/applications/{$application->id}", ['position' => 'SRE'])
            ->assertOk()
            ->assertJsonPath('data.position', 'SRE')
            ->assertJsonPath('data.memo', '残す');
    });

    it('会社名を空にはできない', function () {
        $application = Application::factory()->for($this->user)->create();

        $this->patchJson("/api/applications/{$application->id}", ['company_name' => ''])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('company_name');
    });

    it('状態と終了理由、持ち主は変えられない', function () {
        $application = Application::factory()->for($this->user)->create();

        $this->patchJson("/api/applications/{$application->id}", [
            'status' => 'closed',
            'closed_reason' => 'rejected',
            'user_id' => User::factory()->create()->id,
        ])->assertOk()->assertJsonPath('data.status', 'screening');

        $application->refresh();
        expect($application->status)->toBe(Status::Screening)
            ->and($application->closed_reason)->toBeNull()
            ->and($application->user_id)->toBe($this->user->id)
            ->and($application->histories()->count())->toBe(1);
    });

    it('年収の片方だけを送っても、保存済みの値と比べる', function (array $input) {
        $application = Application::factory()->for($this->user)->create(['salary_min' => 400, 'salary_max' => 500]);

        $this->patchJson("/api/applications/{$application->id}", $input)
            ->assertUnprocessable()
            ->assertJsonValidationErrors('salary_max');
    })->with([[['salary_min' => 600]], [['salary_max' => 300]]]);
});

it('削除すると履歴も消える', function () {
    $application = Application::factory()->for($this->user)->create();

    $this->deleteJson("/api/applications/{$application->id}")->assertNoContent();

    $this->assertDatabaseCount('applications', 0);
    $this->assertDatabaseCount('status_histories', 0);
});

describe('権限', function () {
    it('他人の応募は、存在しない応募と同じ404を返す', function (string $method) {
        $other = Application::factory()->create(['company_name' => '他人の会社']);

        // 入力が正しくなくても、422ではなく404にして存在を知らせない。
        $response = $this->json($method, "/api/applications/{$other->id}", ['company_name' => ''])->assertNotFound();
        $missing = $this->json($method, '/api/applications/999999999', ['company_name' => ''])->assertNotFound();

        expect($response->json('message'))->toBe($missing->json('message'))->not->toBeEmpty()
            ->and($other->fresh()->company_name)->toBe('他人の会社');
    })->with(['GET', 'PATCH', 'DELETE']);

    it('数字で始まるだけのIDでは見つからない', function () {
        $application = Application::factory()->for($this->user)->create();

        $this->getJson("/api/applications/{$application->id}abc")->assertNotFound();
    });

    it('未ログインなら401を返す', function (string $method, string $path) {
        auth()->logout();

        $this->json($method, $path)->assertUnauthorized();
    })->with([
        ['GET', '/api/applications'],
        ['POST', '/api/applications'],
        ['GET', '/api/applications/1'],
        ['PATCH', '/api/applications/1'],
        ['DELETE', '/api/applications/1'],
    ]);
});

describe('一覧', function () {
    it('自分の応募だけを返す', function () {
        $mine = Application::factory()->for($this->user)->create();
        Application::factory()->create();

        $this->getJson('/api/applications')
            ->assertOk()
            ->assertJsonPath('data.*.id', [$mine->id])
            ->assertJsonMissingPath('data.0.histories')
            ->assertJsonPath('meta', ['current_page' => 1, 'last_page' => 1, 'total' => 1]);
    });

    it('1ページに20件ずつ返す', function () {
        Application::factory()->for($this->user)->count(21)->create();

        $first = $this->getJson('/api/applications')
            ->assertJsonCount(20, 'data')
            ->assertJsonPath('meta', ['current_page' => 1, 'last_page' => 2, 'total' => 21]);
        $second = $this->getJson('/api/applications?page=2')->assertJsonCount(1, 'data');

        // 更新日時が同じでも、ページをまたいで重複や抜けがない。
        expect(array_unique([...$first->json('data.*.id'), ...$second->json('data.*.id')]))->toHaveCount(21);
    });

    it('会社名と職種を部分一致で探す', function (string $q, array $expected) {
        foreach (['Alpha 100%', 'alpine_tech', 'ベータ', 'back\\slash'] as $name) {
            Application::factory()->for($this->user)->create(['company_name' => $name, 'position' => '開発']);
        }
        Application::factory()->for($this->user)->create(['company_name' => 'ガンマ', 'position' => 'SRE Alpha']);
        // 絞り込みの条件が、持ち主の条件を打ち消さないこと。
        Application::factory()->create(['company_name' => 'Alpha 他人', 'position' => 'Alpha']);

        $names = $this->getJson('/api/applications?'.http_build_query(['q' => $q]))->assertOk()->json('data.*.company_name');

        expect($names)->toEqualCanonicalizing($expected);
    })->with([
        '大文字小文字を区別しない' => ['ALPHA', ['Alpha 100%', 'ガンマ']],
        '%は文字として扱う' => ['%', ['Alpha 100%']],
        '_は文字として扱う' => ['_', ['alpine_tech']],
        '\\は文字として扱う' => ['\\', ['back\\slash']],
        '濁点は区別する' => ['ヘータ', []],
        '空なら全件' => ['', ['Alpha 100%', 'alpine_tech', 'ベータ', 'back\\slash', 'ガンマ']],
    ]);

    it('状態で絞り込む', function () {
        Application::factory()->for($this->user)->create();
        $offered = Application::factory()->for($this->user)->status(Status::Offered)->create();

        $this->getJson('/api/applications?status=offered')->assertJsonPath('data.*.id', [$offered->id]);
    });

    it('並べ替える', function (string $query, array $expected) {
        foreach ([['B社', 1, 3], ['A社', 2, 1], ['C社', 3, 2]] as [$name, $created, $updated]) {
            Application::factory()->for($this->user)->create([
                'company_name' => $name,
                'created_at' => "2027-01-0{$created}",
                'updated_at' => "2027-02-0{$updated}",
            ]);
        }

        $this->getJson("/api/applications{$query}")->assertJsonPath('data.*.company_name', $expected);
    })->with([
        '初期値は更新日時の新しい順' => ['', ['B社', 'C社', 'A社']],
        '更新日時の新しい順' => ['?sort=updated_at', ['B社', 'C社', 'A社']],
        '登録日時の新しい順' => ['?sort=created_at', ['C社', 'A社', 'B社']],
        '会社名の順' => ['?sort=company_name', ['A社', 'B社', 'C社']],
    ]);

    it('決めた値以外の条件を断る', function (string $query, string $field) {
        $this->getJson("/api/applications?{$query}")->assertUnprocessable()->assertJsonValidationErrors($field);
    })->with([
        ['status=unknown', 'status'],
        ['sort=password', 'sort'],
        ['view=grid', 'view'],
        ['q[]=a', 'q'],
        ['page=0', 'page'],
        ['page=9223372036854775807', 'page'],
    ]);

    it('かんばんでは全件を返し、終了だけ新しい20件にする', function () {
        Application::factory()->for($this->user)->count(25)->create();
        $closed = Application::factory()->for($this->user)
            ->status(Status::Closed, ClosedReason::Rejected)
            ->count(21)
            ->sequence(fn ($sequence) => ['updated_at' => now()->subDays($sequence->index)])
            ->create();

        $data = $this->getJson('/api/applications?view=board')->assertOk()->collect('data');

        expect($data->where('status', 'screening'))->toHaveCount(25)
            ->and($data->where('status', 'closed')->pluck('id')->sort()->values()->all())
            ->toBe($closed->take(20)->pluck('id')->sort()->values()->all());
    });

    it('件数が増えてもSQLの回数は変わらない', function (string $query) {
        $count = function () use ($query) {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->getJson("/api/applications{$query}")->assertOk();

            return count(DB::getQueryLog());
        };

        Application::factory()->for($this->user)->create();
        $one = $count();
        Application::factory()->for($this->user)->count(5)->create();

        expect($count())->toBe($one);
    })->with(['', '?view=board']);
});

it('到達した段階は、取り消した履歴と終了を除いて最も先のものになる', function () {
    $application = Application::factory()->for($this->user)
        ->status(Status::Closed, ClosedReason::Rejected)
        ->create();
    $application->histories()->create([
        'from_status' => Status::Screening,
        'to_status' => Status::Offered,
        'changed_at' => now(),
        'reverted_at' => now(),
    ]);
    $latest = $application->histories()->where('to_status', 'closed')->sole();

    $this->getJson("/api/applications/{$application->id}")
        ->assertJsonPath('data.reached_status', 'screening')
        ->assertJsonPath('data.latest_history_id', $latest->id)
        ->assertJsonCount(3, 'data.histories');
});

it('矛盾した値はDBの制約でも断る', function (array $values) {
    $application = Application::factory()->for($this->user)->create();

    expect(fn () => DB::table('applications')->where('id', $application->id)->update($values))
        ->toThrow(QueryException::class, 'Check constraint');
})->with([
    '理由のない終了' => [['status' => 'closed', 'closed_reason' => null]],
    '終了していないのに理由がある' => [['status' => 'screening', 'closed_reason' => 'rejected']],
    '決めた値以外の状態' => [['status' => 'unknown']],
    '決めた値以外の理由' => [['status' => 'closed', 'closed_reason' => 'unknown']],
    '決めた値以外の働き方' => [['work_style' => 'moon']],
    '決めた値以外の雇用形態' => [['employment_type' => 'king']],
    '志望度の範囲外' => [['interest_level' => 6]],
    '年収の上下が逆' => [['salary_min' => 500, 'salary_max' => 400]],
]);

it('SQLのエラー文言に、応募情報の中身を出さない', function () {
    $application = Application::factory()->for($this->user)->create();

    try {
        DB::table('applications')->where('id', $application->id)->update(['memo' => '秘密のメモ', 'status' => 'unknown']);
        $this->fail('エラーになるはず');
    } catch (QueryException $e) {
        expect($e->getMessage())->toContain('update `applications`')->not->toContain('秘密のメモ');
    }
});
