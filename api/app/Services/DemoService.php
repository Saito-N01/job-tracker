<?php

namespace App\Services;

use App\Exceptions\DemoUnavailableException;
use App\Models\Application;
use App\Models\User;
use Database\Seeders\DemoDataSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DemoService
{
    private const MAX_USERS = 100;

    private const LIFETIME_HOURS = 24;

    public function __construct(
        private DemoDataSeeder $seeder,
        private int $lockSeconds = 3,
    ) {}

    /** ロックの名前はサーバー全体で共通のため、DBごとに分ける。 */
    public static function lockName(): string
    {
        return DB::getDatabaseName().':demo-login';
    }

    /**
     * ダミーデータ入りの利用者を作る。
     *
     * 同時に押されても上限を超えないよう、人数の確認から保存の確定までを1人ずつ行う。
     * ロックを先に外すと、次の人が保存前の人数を数えてしまうため、確定した後に外す。
     */
    public function create(): User
    {
        $name = self::lockName();
        // 誰も知らない値にし、パスワードではログインできないようにする。
        // 暗号化には時間がかかるため、ほかの人を待たせないようロックの前に済ませる。
        $password = Hash::make(Str::random(40));

        if (DB::selectOne('select get_lock(?, ?) as locked', [$name, $this->lockSeconds])->locked !== 1) {
            throw new DemoUnavailableException;
        }

        try {
            return DB::transaction(function () use ($password) {
                if (User::whereNotNull('demo_expires_at')->count() >= self::MAX_USERS) {
                    throw new DemoUnavailableException;
                }

                $user = new User([
                    'name' => 'デモ利用者',
                    'email' => 'demo-'.Str::uuid().'@example.com',
                    'password' => $password,
                ]);
                $user->demo_expires_at = now()->addHours(self::LIFETIME_HOURS);
                $user->save();

                $this->seeder->seed($user);

                return $user;
            });
        } finally {
            DB::selectOne('select release_lock(?)', [$name]);
        }
    }

    /**
     * 期限が来たデモ利用者を、関連データと一緒に消す。
     *
     * 利用者を消すだけだと、MySQL 9.7 の不具合(Bug #121367)で、2件目以降の応募の予定が残る。
     * 連鎖が深くならないよう、応募を先に消す(予定、通知、履歴は一緒に消える)。
     */
    public function purge(): int
    {
        return DB::transaction(function () {
            // 登録と同じく利用者の行からロックし、消している途中の登録を待たせる。
            $userIds = User::where('demo_expires_at', '<=', now())->lockForUpdate()->pluck('id');

            Application::whereIn('user_id', $userIds)->delete();

            return User::whereKey($userIds)->delete();
        });
    }
}
