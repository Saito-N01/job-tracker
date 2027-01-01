# API(Laravel)

転職活動管理アプリのAPIと定期処理です。アプリの説明、起動方法、設計の理由は、[リポジトリのREADME](../README.md) にあります。

## 主なフォルダ

| 場所 | 内容 |
|---|---|
| [`routes/api.php`](routes/api.php) | APIの一覧。ログインの要否と、持ち主の確認もここで決める |
| [`routes/console.php`](routes/console.php) | 定期処理の時刻 |
| [`app/Http`](app/Http) | リクエストの受け取り、入力の検証、返す形 |
| [`app/Policies`](app/Policies) | データの持ち主かどうかの確認 |
| [`app/Services`](app/Services) | 状態の変更、集計、通知、デモ、求人の読み取りなどの処理 |
| [`app/Enums`](app/Enums) | 状態や働き方など、決まった値の一覧 |
| [`app/Support`](app/Support) | 日本時間の日付、カレンダーの書き出し、Claude API の呼び出し |
| [`database/migrations`](database/migrations) | テーブルとDBの制約 |
| [`tests/Feature`](tests/Feature) | APIの入口から確かめるテスト |

読み始めるなら、状態の変更を受け持つ [`StatusRules.php`](app/Services/StatusRules.php) と [`StatusService.php`](app/Services/StatusService.php) がおすすめです。

## よく使うコマンド

アプリを起動した状態で、リポジトリのいちばん上のフォルダから実行します。

| 目的 | コマンド |
|---|---|
| テスト | `docker compose exec api php artisan test` |
| 一部のテスト | `docker compose exec api php artisan test --filter=ReminderTest` |
| 書き方の検査 | `docker compose exec api ./vendor/bin/pint --test` |
| 書き方を直す | `docker compose exec api ./vendor/bin/pint` |
| 利用者を作る | `docker compose exec api php artisan user:create yamada@example.com 山田` |
| パスワードを設定し直す | `docker compose exec api php artisan user:password yamada@example.com` |
