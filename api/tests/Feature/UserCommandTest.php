<?php

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

it('登録が無効でも利用者を作れる', function () {
    config(['app.registration_enabled' => false]);

    $this->artisan('user:create', ['email' => 'yamada@example.com', 'name' => '山田'])
        ->expectsQuestion('パスワード', 'password')
        ->assertSuccessful();

    $user = User::sole();
    expect($user->email)->toBe('yamada@example.com')
        ->and($user->name)->toBe('山田')
        ->and(Hash::check('password', $user->password))->toBeTrue();
});

it('入力が正しくなければ利用者を作らない', function (string $email, string $password) {
    User::factory()->create(['email' => 'used@example.com']);

    $this->artisan('user:create', ['email' => $email, 'name' => '山田'])
        ->expectsQuestion('パスワード', $password)
        ->assertFailed();

    expect(User::count())->toBe(1);
})->with([
    '短いパスワード' => ['yamada@example.com', '1234567'],
    '登録済み' => ['used@example.com', 'password'],
    'メールアドレスの形式違い' => ['yamada', 'password'],
]);

it('パスワードを変更できる', function () {
    $user = User::factory()->create(['email' => 'yamada@example.com', 'password' => 'old-password']);

    $this->artisan('user:password', ['email' => 'yamada@example.com'])
        ->expectsQuestion('新しいパスワード', 'new-password')
        ->assertSuccessful();

    expect(Hash::check('new-password', $user->fresh()->password))->toBeTrue();
});

it('短いパスワードには変更しない', function () {
    $user = User::factory()->create(['email' => 'yamada@example.com', 'password' => 'old-password']);

    $this->artisan('user:password', ['email' => 'yamada@example.com'])
        ->expectsQuestion('新しいパスワード', '1234567')
        ->assertFailed();

    expect(Hash::check('old-password', $user->fresh()->password))->toBeTrue();
});

it('存在しない利用者のパスワードは変更できない', function () {
    $this->artisan('user:password', ['email' => 'nobody@example.com'])->assertFailed();
});
