<?php

namespace App\Providers;

use App\Exceptions\DemoUnavailableException;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        RateLimiter::for('login', function (Request $request) {
            // 検証より先に動くため、文字列以外が届くこともある。
            $email = $request->input('email');
            $email = is_string($email) ? Str::lower($email) : '';

            return [
                // メールアドレスを変えながら大勢のパスワードを試すのを防ぐ。
                Limit::perMinute(30)->by('ip:'.$request->ip()),
                // 1人のパスワードを何度も試すのを防ぐ。
                Limit::perMinute(5)->by($email.'|'.$request->ip()),
            ];
        });

        // 登録はメールアドレスを変えながら繰り返せるため、IPだけで数える。
        RateLimiter::for('register', fn (Request $request) => Limit::perMinute(5)->by($request->ip()));

        RateLimiter::for('demo-login', fn (Request $request) => Limit::perHour(20)
            ->by($request->ip())
            ->response(fn () => throw new DemoUnavailableException));
    }
}
