<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;

uses(RefreshDatabase::class);

// Sanctum は Origin を見て、自分の画面からのリクエストだけを Cookie で認証する。
beforeEach(function () {
    $this->withHeader('Origin', 'http://localhost');
    config(['app.registration_enabled' => true]);
});

function registration(array $overrides = []): array
{
    return [
        'name' => '山田',
        'email' => 'yamada@example.com',
        'password' => 'password',
        ...$overrides,
    ];
}

describe('登録', function () {
    it('登録するとログイン状態になる', function () {
        $this->postJson('/api/register', registration())
            ->assertCreated()
            ->assertExactJson(['data' => [
                'id' => User::sole()->id,
                'name' => '山田',
                'email' => 'yamada@example.com',
                'is_demo' => false,
            ]]);

        $this->assertAuthenticatedAs(User::sole(), 'web');
    });

    it('8文字未満のパスワードを断る', function () {
        $this->postJson('/api/register', registration(['password' => '1234567']))
            ->assertUnprocessable()
            ->assertJsonPath('errors.password.0', 'パスワードは8文字以上で入力してください。');

        expect(User::count())->toBe(0);
    });

    it('使えないパスワードを断る', function (string $password, string $message) {
        $this->postJson('/api/register', registration(['password' => $password]))
            ->assertUnprocessable()
            ->assertJsonPath('errors.password', [$message]);

        expect(User::count())->toBe(0);
    })->with([
        '51文字' => [str_repeat('a', 51), 'パスワードは50文字以内で入力してください。'],
        '日本語' => ['passwordあ', 'パスワードは半角の英数字と記号だけで入力してください。'],
        '全角英数字' => ['ｐａｓｓｗｏｒｄ', 'パスワードは半角の英数字と記号だけで入力してください。'],
        '空白' => ['pass word', 'パスワードは半角の英数字と記号だけで入力してください。'],
        '末尾の改行' => ["password\n", 'パスワードは半角の英数字と記号だけで入力してください。'],
    ]);

    it('半角の英数字と記号なら50文字まで登録できる', function (string $password) {
        $this->postJson('/api/register', registration(['password' => $password]))->assertCreated();
    })->with([
        '50文字' => [str_repeat('a', 50)],
        'すべての記号' => ['!"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~'],
    ]);

    it('パスワードが文字列でなくてもエラーで落ちない', function () {
        $this->postJson('/api/register', registration(['password' => ['a']]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('password');
    });

    it('登録済みのメールアドレスを断る', function () {
        User::factory()->create(['email' => 'yamada@example.com']);

        $this->postJson('/api/register', registration(['email' => 'YAMADA@example.com']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');
    });

    it('登録が無効なら、入力内容に関係なく403を返す', function () {
        config(['app.registration_enabled' => false]);

        $this->postJson('/api/register', registration())->assertForbidden();
        $this->postJson('/api/register')->assertForbidden();

        expect(User::count())->toBe(0);
    });

    it('登録するとセッションIDが変わる', function () {
        $this->startSession();
        $before = session()->getId();

        $this->postJson('/api/register', registration())->assertCreated();

        expect(session()->getId())->not->toBe($before);
    });

    it('同じIPでは1分に5回まで', function () {
        foreach (range(1, 5) as $ignored) {
            $this->postJson('/api/register')->assertUnprocessable();
        }

        $this->postJson('/api/register', registration())->assertTooManyRequests();
        expect(User::count())->toBe(0);

        $this->travel(61)->seconds();
        $this->postJson('/api/register', registration())->assertCreated();
    });

    it('登録が有効かどうかを返す', function (bool $enabled) {
        config(['app.registration_enabled' => $enabled]);

        $this->getJson('/api/config')->assertOk()->assertExactJson(['registration_enabled' => $enabled]);
    })->with([true, false]);
});

describe('ログイン', function () {
    beforeEach(function () {
        $this->user = User::factory()->create(['email' => 'yamada@example.com', 'password' => 'password']);
    });

    it('正しい情報でログインできる', function () {
        $this->postJson('/api/login', ['email' => 'yamada@example.com', 'password' => 'password'])
            ->assertOk()
            ->assertJsonPath('data.id', $this->user->id)
            ->assertJsonMissingPath('data.password');

        $this->assertAuthenticatedAs($this->user, 'web');
    });

    it('ログインするとセッションIDが変わる', function () {
        $this->startSession();
        $before = session()->getId();

        $this->postJson('/api/login', ['email' => 'yamada@example.com', 'password' => 'password'])->assertOk();

        expect(session()->getId())->not->toBe($before);
    });

    it('メールアドレスとパスワードのどちらが違っても同じ内容を返す', function (string $email, string $password) {
        $this->postJson('/api/login', compact('email', 'password'))
            ->assertUnprocessable()
            ->assertJsonPath('errors.email.0', 'メールアドレスかパスワードが違います。');

        $this->assertGuest('web');
    })->with([
        'パスワード違い' => ['yamada@example.com', 'wrong-password'],
        '存在しない利用者' => ['nobody@example.com', 'password'],
    ]);

    it('同じメールアドレスとIPでは1分に5回まで', function () {
        foreach (range(1, 5) as $ignored) {
            $this->postJson('/api/login', ['email' => 'yamada@example.com', 'password' => 'wrong-password'])
                ->assertUnprocessable();
        }

        // 大文字に変えても回数は引き継ぐ。
        $this->postJson('/api/login', ['email' => 'YAMADA@example.com', 'password' => 'password'])
            ->assertTooManyRequests();

        $this->postJson('/api/login', ['email' => 'other@example.com', 'password' => 'password'])
            ->assertUnprocessable();

        $this->travel(61)->seconds();
        $this->postJson('/api/login', ['email' => 'yamada@example.com', 'password' => 'password'])->assertOk();
    });

    it('メールアドレスを変えても、同じIPからは1分に30回まで', function () {
        $attempt = fn (string $name) => $this->postJson('/api/login', ['email' => "{$name}@example.com"]);
        $records = fn () => count(Cache::store()->getStore()->all());

        foreach (range(1, 30) as $i) {
            $attempt("user{$i}")->assertUnprocessable();
        }
        $before = $records();
        $attempt('another')->assertTooManyRequests()->assertHeader('Retry-After');
        // 断った分は記録しない。
        expect($records())->toBe($before);

        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.5']);
        $attempt('another')->assertUnprocessable();

        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])->travel(61)->seconds();
        $attempt('another')->assertUnprocessable();
    });

    it('メールアドレスが文字列でなくてもエラーで落ちない', function () {
        $this->postJson('/api/login', ['email' => ['a'], 'password' => 'password'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');
    });

    it('ログアウトするとセッションが無効になる', function () {
        $this->postJson('/api/login', ['email' => 'yamada@example.com', 'password' => 'password'])->assertOk();

        $this->postJson('/api/logout')->assertNoContent();

        $this->assertGuest('web');
    });
});

it('自分の画面以外からの登録は、利用者を作らずに403を返す', function (?string $origin) {
    $this->flushHeaders();
    $headers = $origin === null ? [] : ['Origin' => $origin];

    $this->postJson('/api/register', registration(), $headers)->assertForbidden();

    expect(User::count())->toBe(0);
})->with(['Originなし' => [null], '別のサイト' => ['https://evil.example']]);

it('自分の画面以外からのログインは403を返す', function (?string $origin) {
    User::factory()->create(['email' => 'yamada@example.com', 'password' => 'password']);
    $this->flushHeaders();
    $headers = $origin === null ? [] : ['Origin' => $origin];

    $this->postJson('/api/login', ['email' => 'yamada@example.com', 'password' => 'password'], $headers)
        ->assertForbidden();
})->with(['Originなし' => [null], '別のサイト' => ['https://evil.example']]);

it('未ログインなら401を返す', function (string $method, string $path) {
    $this->json($method, $path)->assertUnauthorized();
})->with([
    ['GET', '/api/user'],
    ['POST', '/api/logout'],
]);

it('ブラウザで直接開いても401を返す', function () {
    $this->get('/api/user')->assertUnauthorized();
});

it('パスワードを変えると、ログイン済みの端末は次の通信で401になる', function () {
    $user = User::factory()->create(['password' => 'old-password']);
    $this->postJson('/api/login', ['email' => $user->email, 'password' => 'old-password'])->assertOk();
    $this->withCredentials()->withCookie(config('session.cookie'), session()->getId());

    // 前のリクエストで読み込んだ利用者を使い回さず、Cookie から確認し直す。
    Auth::forgetGuards();
    $this->getJson('/api/user')->assertOk();

    $this->artisan('user:password', ['email' => $user->email])
        ->expectsQuestion('新しいパスワード', 'new-password')
        ->assertSuccessful();

    Auth::forgetGuards();
    $this->getJson('/api/user')->assertUnauthorized();
});

describe('CSRF', function () {
    // Laravel はテスト中だけ CSRF の確認を省くため、本番と同じ動きに戻す。
    beforeEach(fn () => $this->app['env'] = 'production');

    it('トークンのない書き込みを419で断る', function (string $path) {
        $this->postJson($path)->assertStatus(419);
    })->with(['/api/register', '/api/login', '/api/logout']);

    it('正しいトークンがあれば通す', function () {
        $user = User::factory()->create(['password' => 'password']);
        $this->startSession();
        session()->save();

        $this->withCredentials()
            ->withCookie(config('session.cookie'), session()->getId())
            ->postJson('/api/login', ['email' => $user->email, 'password' => 'password'], ['X-CSRF-TOKEN' => csrf_token()])
            ->assertOk();
    });
});

it('デモ利用者かどうかを返す', function () {
    $user = User::factory()->create(['demo_expires_at' => now()->addDay()]);

    $this->actingAs($user)->getJson('/api/user')->assertOk()->assertJsonPath('data.is_demo', true);
});

it('セッションは7日間続き、CookieはSameSite=Laxになる', function () {
    expect(config('session.lifetime'))->toBe(10080)
        ->and(config('session.same_site'))->toBe('lax')
        ->and(config('session.http_only'))->toBeTrue();
});
