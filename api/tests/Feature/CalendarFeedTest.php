<?php

use App\Models\User;
use App\Services\CalendarFeed;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

it('発行したURLは一度だけ返し、DBにはハッシュ値だけを残す', function () {
    config(['app.url' => 'https://jobs.example']);

    // 偽の Host を送られても、URLは設定した公開先で作る。
    $response = $this->postJson('http://evil.example/api/calendar-feed')->assertCreated();

    expect($response->json('url'))->toMatch('#^https://jobs\.example/api/calendar/[A-Za-z0-9]{48}\.ics$#')
        ->and($response->headers->get('Cache-Control'))->toContain('no-store');

    $token = basename($response->json('url'), '.ics');
    expect($this->user->refresh()->calendar_token_hash)->toBe(hash('sha256', $token))
        ->and(json_encode($this->user->getAttributes()))->not->toContain($token);

    $this->getJson('/api/calendar-feed')->assertOk()->assertExactJson(['created_at' => $response->json('created_at')]);
});

it('利用者をJSONにしても、ハッシュ値は出ない', function () {
    app(CalendarFeed::class)->issue($this->user);

    expect($this->user->toArray())->not->toHaveKey('calendar_token_hash')
        ->and($this->getJson('/api/user')->assertOk()->content())->not->toContain('calendar');
});

it('未発行なら、発行日時は空になる', function () {
    $this->getJson('/api/calendar-feed')->assertOk()->assertExactJson(['created_at' => null]);
});

it('作り直すと、URLと発行日時が変わる', function () {
    $this->travelTo('2027-01-05 01:30:00');
    $first = $this->postJson('/api/calendar-feed')->assertJsonPath('created_at', '2027-01-05T01:30:00.000000Z');
    $oldHash = $this->user->refresh()->calendar_token_hash;

    $this->travelTo('2027-01-06 01:30:00');
    $second = $this->postJson('/api/calendar-feed')->assertCreated()->assertJsonPath('created_at', '2027-01-06T01:30:00.000000Z');

    expect($second->json('url'))->not->toBe($first->json('url'))
        ->and($this->user->refresh()->calendar_token_hash)->not->toBe($oldHash);
});

it('止めると未発行に戻る', function () {
    $this->postJson('/api/calendar-feed')->assertCreated();

    $this->deleteJson('/api/calendar-feed')->assertNoContent();

    $this->getJson('/api/calendar-feed')->assertExactJson(['created_at' => null]);
    $this->assertDatabaseHas('users', [
        'id' => $this->user->id,
        'calendar_token_hash' => null,
        'calendar_token_created_at' => null,
    ]);
});

it('未発行のまま止めても、エラーにしない', function () {
    $this->deleteJson('/api/calendar-feed')->assertNoContent();
});

it('ほかの人のURLには影響しない', function () {
    $other = User::factory()->create();
    app(CalendarFeed::class)->issue($other);
    $hash = $other->refresh()->calendar_token_hash;

    $this->postJson('/api/calendar-feed')->assertCreated();
    $this->deleteJson('/api/calendar-feed')->assertNoContent();

    expect($hash)->not->toBeNull()
        ->and($other->refresh()->calendar_token_hash)->toBe($hash);
});

it('未ログインなら401を返す', function (string $method) {
    auth()->logout();

    $this->json($method, '/api/calendar-feed')->assertUnauthorized();
})->with(['GET', 'POST', 'DELETE']);
