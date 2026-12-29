<?php

use App\Enums\Status;
use App\Models\Application;
use App\Models\Reminder;
use App\Models\Schedule;
use App\Models\StatusHistory;
use App\Models\User;
use App\Services\DemoService;
use App\Services\ReminderService;
use App\Services\StatusRules;
use Carbon\CarbonImmutable;
use Database\Seeders\DemoDataSeeder;
use Illuminate\Console\Scheduling\Schedule as Scheduler;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Hashing\HashManager;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost');
});

function demoLogin(string $ip = '203.0.113.1', array $headers = [])
{
    return test()->withServerVariables(['REMOTE_ADDR' => $ip])->postJson('/api/demo-login', [], $headers);
}

describe('デモログイン', function () {
    it('24時間使える利用者を作り、ログイン状態にする', function () {
        $this->travelTo(jst('2027-01-05 10:00'));

        $response = demoLogin()->assertCreated();

        $user = User::sole();
        $response->assertExactJson(['data' => [
            'id' => $user->id, 'name' => 'デモ利用者', 'email' => $user->email, 'is_demo' => true,
        ]]);
        expect($user->demo_expires_at->equalTo(jst('2027-01-06 10:00')))->toBeTrue();
        $this->assertAuthenticatedAs($user, 'web');
    });

    it('押すたびに別の利用者を作り、互いのデータは見えない', function () {
        demoLogin()->assertCreated();
        $first = Application::pluck('id');
        demoLogin()->assertCreated();

        $visible = $this->getJson('/api/applications')->json('data.*.id');

        expect(User::count())->toBe(2)
            ->and($visible)->toHaveCount($first->count())
            ->and(array_intersect($visible, $first->all()))->toBe([]);
    });

    it('自分の画面以外からは403で断り、利用者を作らない', function () {
        $this->withoutHeader('Origin');

        demoLogin()->assertForbidden();

        expect(User::count())->toBe(0);
    });

    it('ダミーデータを作れなければ、利用者も残さず、ロックも外す', function () {
        $this->mock(DemoDataSeeder::class)->shouldReceive('seed')->andThrow(new RuntimeException('失敗'));

        demoLogin()->assertInternalServerError();

        $lock = DB::selectOne('select is_free_lock(?) as free', [DemoService::lockName()]);
        expect(User::count())->toBe(0)->and($lock->free)->toBe(1);
        $this->assertGuest('web');
    });
});

describe('ダミーデータ', function () {
    beforeEach(function () {
        $this->travelTo(jst('2027-01-05 23:30'));
        demoLogin()->assertCreated();
    });

    it('全状態の応募があり、求人を比べられる', function () {
        $applications = Application::all();

        expect($applications->pluck('status')->unique()->count())->toBe(count(Status::cases()))
            ->and($applications->whereNotNull('salary_max')->whereNotNull('annual_holidays')->count())->toBeGreaterThanOrEqual(4);
    });

    it('履歴は、実際に選べる変更だけでできている', function () {
        foreach (Application::with('histories')->get() as $application) {
            $from = null;
            foreach ($application->histories as $history) {
                expect($history->from_status)->toBe($from);
                if ($from !== null) {
                    expect(StatusRules::targets($from))->toContain($history->to_status);
                }
                if ($history->to_status === Status::Closed) {
                    expect(StatusRules::reasons($from))->toContain($history->closed_reason);
                }
                $from = $history->to_status;
            }

            expect($application->status)->toBe($from)
                ->and($application->closed_reason)->toBe($application->histories->last()->closed_reason)
                ->and($application->histories->pluck('changed_at')->map->getTimestamp()->all())
                ->toBe($application->histories->pluck('changed_at')->map->getTimestamp()->sort()->values()->all());
        }

        expect(StatusHistory::where('changed_at', '>', now())->count())->toBe(0);
    });

    it('通過率が、書類 2/3、面接 1/1 になる', function () {
        $this->getJson('/api/stats')
            ->assertJsonPath('screening', ['passed' => 2, 'failed' => 1, 'rate' => 67])
            ->assertJsonPath('interviewing', ['passed' => 1, 'failed' => 0, 'rate' => 100]);
    });

    it('1日後、3日後、5日後(日本時間)の予定がホームに出る', function () {
        $dates = collect($this->getJson('/api/home')->json('upcoming'))
            ->map(fn (array $schedule) => CarbonImmutable::parse($schedule['scheduled_at'])->setTimezone('Asia/Tokyo')->toDateString());

        expect($dates->all())->toBe(['2027-01-06', '2027-01-08', '2027-01-10']);
    });

    it('未読の通知が2件あり、毎朝の処理が動いても重複しない', function () {
        $this->getJson('/api/reminders')->assertJsonPath('unread_count', 2)->assertJsonCount(2, 'data');

        expect(app(ReminderService::class)->generate(now()->toImmutable()))->toBe(0)
            ->and(Reminder::count())->toBe(2);
    });
});

describe('回数と人数の制限', function () {
    it('同じIPからは1時間に20回まで作れる', function () {
        foreach (range(1, 20) as $i) {
            demoLogin()->assertCreated();
        }

        // X-Forwarded-For は送る側が自由に書けるため、変えても別のIPとして数えない。
        demoLogin(headers: ['X-Forwarded-For' => '198.51.100.7'])
            ->assertTooManyRequests()
            ->assertJsonPath('message', '時間をおいて試してください。');
        demoLogin('203.0.113.2')->assertCreated();
        expect(User::count())->toBe(21);

        $this->travel(61)->minutes();
        demoLogin()->assertCreated();
    });

    it('デモ利用者は100人まで作れ、普通の利用者は数えない', function () {
        User::factory()->count(3)->create();
        User::factory()->count(99)->create(['demo_expires_at' => now()->addHour()]);

        demoLogin('203.0.113.1')->assertCreated();
        demoLogin('203.0.113.2')
            ->assertTooManyRequests()
            ->assertJsonPath('message', '時間をおいて試してください。');

        expect(User::whereNotNull('demo_expires_at')->count())->toBe(100);
    });

    it('時間のかかるパスワードの暗号化は、ロックを取る前に済ませる', function () {
        $hash = new class(app()) extends HashManager
        {
            /** @var list<int> */
            public array $lockWasFree = [];

            public function make($value, array $options = []): string
            {
                $this->lockWasFree[] = DB::selectOne('select is_free_lock(?) as free', [DemoService::lockName()])->free;

                return parent::make($value, $options);
            }
        };
        Hash::swap($hash);

        demoLogin()->assertCreated();

        expect($hash->lockWasFree)->toBe([1]);
    });

    it('ほかの人が作っている途中で順番が来なければ、作らずに断る', function () {
        config(['database.connections.other' => config('database.connections.'.config('database.default'))]);
        DB::connection('other')->selectOne('select get_lock(?, 0)', [DemoService::lockName()]);
        $this->app->bind(DemoService::class, fn () => new DemoService(app(DemoDataSeeder::class), lockSeconds: 0));

        demoLogin()->assertTooManyRequests();
        DB::purge('other');

        expect(User::count())->toBe(0);
    });
});

describe('登録数の上限', function () {
    beforeEach(function () {
        demoLogin()->assertCreated();
        $this->demo = User::sole();
    });

    it('デモの応募は100件までで、消せばまた登録できる', function () {
        Application::factory()->for($this->demo)->count(99 - $this->demo->applications()->count())->create();
        $input = ['company_name' => '青空システム', 'position' => 'エンジニア', 'status' => 'screening'];

        $id = $this->postJson('/api/applications', $input)->assertCreated()->json('data.id');
        $this->postJson('/api/applications', $input)
            ->assertUnprocessable()
            ->assertJsonPath('message', 'デモで登録できる応募先は100件までです。');
        expect($this->demo->applications()->count())->toBe(100);

        $this->deleteJson("/api/applications/{$id}")->assertNoContent();
        $this->postJson('/api/applications', $input)->assertCreated();
    });

    it('デモの予定は、全応募を合わせて200件まで', function () {
        [$first, $second] = $this->demo->applications()->take(2)->get();
        Schedule::factory()->for($first)->count(199 - $this->demo->schedules()->count())->create();
        $input = ['type' => 'interview', 'title' => '面接', 'scheduled_at' => '2027-01-08T10:00:00+09:00'];

        $this->postJson("/api/applications/{$first->id}/schedules", $input)->assertCreated();
        $this->postJson("/api/applications/{$second->id}/schedules", $input)
            ->assertUnprocessable()
            ->assertJsonPath('message', 'デモで登録できる予定は200件までです。');

        expect($this->demo->schedules()->count())->toBe(200);
    });

    it('普通の利用者には上限がない', function () {
        $user = User::factory()->create();
        $application = Application::factory()->for($user)->count(100)->create()->first();
        Schedule::factory()->for($application)->count(200)->create();
        auth()->forgetGuards();
        $this->flushSession();
        $this->actingAs($user);

        $this->postJson('/api/applications', ['company_name' => '青空', 'position' => 'SE', 'status' => 'screening'])->assertCreated();
        $this->postJson("/api/applications/{$application->id}/schedules", [
            'type' => 'interview', 'title' => '面接', 'scheduled_at' => '2027-01-08T10:00:00+09:00',
        ])->assertCreated();
    });

    it('同時に送られても超えないよう、数える前に利用者の行をロックする', function () {
        DB::enableQueryLog();
        $this->postJson('/api/applications', ['company_name' => '青空', 'position' => 'SE', 'status' => 'screening'])->assertCreated();

        $queries = collect(DB::getQueryLog())->pluck('query');
        $lock = $queries->search(fn (string $sql) => str_contains($sql, '`users`') && str_ends_with($sql, 'for update'));
        $count = $queries->search(fn (string $sql) => str_contains($sql, 'count(*)') && str_contains($sql, '`applications`'));
        expect($lock)->toBeInt()->and($count)->toBeGreaterThan($lock);
    });
});

describe('期限切れの削除', function () {
    it('期限が来たデモ利用者だけを、関連データと一緒に消す', function () {
        $this->travelTo(jst('2027-01-05 10:00'));
        demoLogin()->assertCreated();
        $expired = User::sole();
        $this->travel(1)->minutes();
        demoLogin()->assertCreated();
        $active = User::latest('id')->first();
        $normal = User::factory()->create();

        $this->travelTo(jst('2027-01-06 10:00'));
        $this->artisan('demo:purge')->expectsOutputToContain('1人')->assertSuccessful();

        expect(User::orderBy('id')->pluck('id')->all())->toBe([$active->id, $normal->id])
            ->and(Application::where('user_id', $expired->id)->count())->toBe(0)
            ->and(Application::where('user_id', $active->id)->count())->toBeGreaterThan(0)
            ->and(Reminder::pluck('user_id')->unique()->all())->toBe([$active->id])
            ->and(Schedule::count())->toBe($active->schedules()->count())
            ->and(StatusHistory::distinct()->count('application_id'))->toBe($active->applications()->count());
    });

    it('消された後の操作は401になる', function () {
        demoLogin()->assertCreated();
        $this->travel(25)->hours();
        $this->artisan('demo:purge');
        auth()->forgetGuards();

        $this->getJson('/api/home')->assertUnauthorized();
    });

    it('1時間ごとに動く', function () {
        Artisan::call('schedule:list');
        $event = collect(app(Scheduler::class)->events())->sole(fn ($event) => str_contains($event->command, 'demo:purge'));

        expect($event->expression)->toBe('0 * * * *');
    });
});
