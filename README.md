# 転職活動管理アプリ

応募先の選考状況と求人の条件を、1か所で比べて管理するWebアプリです。

- **現在の状態**: ローカルで動作します。公開環境はまだありません。
- **使用技術**: Laravel 13 / PHP 8.5、Next.js 16 / React 19 / TypeScript、MySQL 9.7、Caddy、Docker Compose、GitHub Actions
- **作り方**: 何を作るかと設計の判断は作者が行い、コードとテストの実装には AI(Claude Code)を使いました。

![かんばん画面。検討中、書類選考、面接、内定、終了の5列に、応募先のカードが並ぶ](images/kanban.png)

## できること

| 画面 | 内容 |
|---|---|
| ホーム | 今日から7日間の予定と、状態ごとの件数 |
| 応募先の一覧 | 検索、絞り込み、並べ替え、ページ送り |
| 応募先の追加 | 手で入力する。求人ページの文章を貼り付けると、AI(Claude)が入力欄を埋める(任意) |
| かんばん | ドラッグかメニューで選考を進める |
| 詳細 | 状態の変更と取り消し、履歴、予定と振り返り |
| 比較 | 2〜4件の求人を並べ、最も良い値を強調する |
| 集計 | 書類と面接の通過率と、数え方の内訳 |
| 通知 | 予定の3日前と当日に、アプリの中で知らせる |
| カレンダー連携 | 予定を、Google や Apple のカレンダーに表示するための専用URLを発行する |

登録しなくても、架空のデータが入ったデモを試せます。デモの環境は利用者ごとに分かれ、24時間で削除されます。

画面の画像は、すべてデモの架空のデータです。

**比較**: 項目ごとに、最も条件の良い値に色を付けます。

![比較画面。3社の求人が表に並び、最も高い年収、最も多い年間休日、最も短い残業時間に色が付いている](images/compare.png)

**詳細**: 選考を進める操作、予定、状態の履歴を1か所で扱います。

![詳細画面。選考の進み具合と操作のボタン、求人の内容、予定、状態の履歴が並ぶ](images/detail.png)

## 構成

コードの場所は、[api/README.md](api/README.md) と [web/README.md](web/README.md) にまとめています。

```mermaid
flowchart LR
    browser[ブラウザ] --> caddy[Caddy<br>振り分け]
    calendar[外部のカレンダー] -->|専用URLを定期的に読む| caddy
    caddy -->|/api と /sanctum| api[Laravel<br>API]
    caddy -->|その他| web[Next.js<br>画面]
    api --> db[(MySQL)]
    api -->|貼り付けた求人の文章| claude[Claude API<br>外部サービス]
    scheduler[Laravel<br>定期処理] --> db
```

定期処理は、毎朝7時(日本時間)に予定の通知を作り、1時間ごとに期限の切れたデモと、回数制限の古い記録を削除します。

## データ

```mermaid
erDiagram
    users ||--o{ applications : "応募先を持つ"
    applications ||--o{ status_histories : "状態の変更を記録する"
    applications ||--o{ schedules : "予定を持つ"
    schedules ||--o{ reminders : "通知を作る"
    users ||--o{ reminders : "通知を受け取る"

    users {
        bigint id PK
        string name
        string email UK
        string password
        timestamp demo_expires_at "デモ利用者だけ"
        string calendar_token_hash UK "連携中だけ"
        timestamp calendar_token_created_at
    }
    applications {
        bigint id PK
        bigint user_id FK
        string company_name
        string position
        string status
        string closed_reason "終了時だけ"
        int salary_max "ほかに勤務地、休日、残業など"
    }
    status_histories {
        bigint id PK
        bigint application_id FK
        string from_status "登録時は空"
        string to_status
        string closed_reason
        timestamp changed_at
        timestamp reverted_at "取り消した日時"
    }
    schedules {
        bigint id PK
        bigint application_id FK
        string type
        string title
        timestamp scheduled_at
        timestamp done_at
        text review_memo
    }
    reminders {
        bigint id PK
        bigint user_id FK
        bigint schedule_id FK
        string kind "3日前か当日"
        timestamp target_at
        timestamp read_at
    }
```

## 設計の理由

- **画面とAPIを同じオリジンにする**: Caddy で振り分けます。ログイン状態は JavaScript から読めない Cookie(HttpOnly)で持ち、CORS の設定も要りません。
- **状態の変更は履歴に残し、取り消しても消さない**: 取り消しの日時を記録します。通過率は「今の状態」ではなく「取り消されていない履歴で到達した状態」から計算するため、終了した応募も正しく数えられます。
- **古い画面からの変更を断る**: 状態を変えるとき、見ていた履歴のIDも送ります。別の画面で先に変わっていれば 409 を返し、上書きや二重の変更を防ぎます。
- **日時はUTCで保存し、日付は日本時間で判定する**: 「今日の予定」や通知が、サーバーや端末の時刻の設定に左右されません。
- **他人のデータは「存在しない」と同じ応答にする**: 403 ではなく 404 を返し、そのIDのデータがあること自体を教えません。
- **値の制約をDBにも置く**: 状態の種類や、年収の下限と上限の関係などは、入力の検証に加えて CHECK 制約でも守ります。
- **カレンダーは、専用URLを読みに来てもらう**: 予定をこちらから送る方式と違い、外部サービスのアカウントやトークンを預からず、1つの作りで主なカレンダーに対応できます。毎回全件を返すので、一度失敗しても次で最新にそろいます。引き換えに、反映は遅れます。
- **カレンダー用URLは、合鍵として扱う**: カレンダーはログインできないため、URLに入れた48文字の乱数で利用者を決めます。DBにはハッシュ値だけを残し、作り直しと停止ですぐ無効にできます。エラーのログにもURLを残しません。
- **求人は、URLではなく文章を貼り付けてもらう**: 自動アクセスを規約で禁じる求人サイトがあるためです。サーバーに任意のURLを読ませる作りに伴う危険(SSRF)も避けられます。
- **AIの結果は、入力欄の下書きとして扱う**: 値の範囲はサーバーで検査しますが、「125日」を「120日」と読むような誤りは見つけられません。そのため自動では登録せず、本人が確かめてから登録します。
- **貼り付けた文章を残さない**: DBに保存せず、ログにも結果の種類やトークン数などだけを残します。
- **AIの利用は、回数と同時実行を制限する**: 1回ごとに料金がかかり、応答を待つ間はPHPの処理枠を1つ使い続けるためです。上限に達しても、手での登録は使えます。
- **テストも MySQL で動かす**: 照合順序や制約の動きが、実際に使うDBと同じになります。

## 起動方法

必要なもの: Docker(Docker Compose を含む)。`.env.example` の値はローカル専用です。

1. 設定ファイルを用意します。

   ```bash
   cp .env.example .env && cp api/.env.example api/.env
   ```

2. 依存パッケージを入れます。

   ```bash
   docker compose run --rm --no-deps api composer install
   ```

   ```bash
   docker compose run --rm --no-deps web npm ci
   ```

3. 鍵とテーブルを作ります。

   ```bash
   docker compose run --rm --no-deps api php artisan key:generate
   ```

   ```bash
   docker compose run --rm api php artisan migrate
   ```

4. 起動して、<http://localhost:8080> を開きます。

   ```bash
   docker compose up -d
   ```

求人ページの読み取りを使う場合だけ、`api/.env` の `ANTHROPIC_API_KEY` に、[Claude Console](https://platform.claude.com/) で作ったAPIキーを書きます。利用には料金がかかります。空のままなら貼り付け欄が出ないだけで、ほかの機能はすべて動きます。

Linux では、起動の前に書き込みの許可も必要です。

```bash
docker compose run --rm --no-deps api chmod -R a+w storage bootstrap/cache
```

## テスト

どれも、アプリを起動した状態で実行します。

| 種類 | 対象 | コマンド |
|---|---|---|
| Pest | API、権限、状態の遷移、集計、カレンダーの書き出し、求人の読み取り(偽の応答を使い、APIキーは不要) | `docker compose exec api php artisan test` |
| Vitest | 画面の部品と計算 | `docker compose exec web npm test` |
| Playwright | デモの開始から登録、状態の変更、取り消し、比較まで | 下の手順 |

Playwright はブラウザを動かすため、Docker の外で実行します(Node.js 24 が必要)。`web` フォルダに移ってから実行します。

```bash
cd web
```

最初の1回だけ、テスト用のブラウザを入れます。

```bash
npx playwright install --only-shell chromium
```

```bash
npm run test:e2e
```

GitHub Actions では、これらに加えて書き方の検査(Pint、ESLint)、型の検査、ビルドを、PRごとに実行します。

## 制限事項

- 公開環境はまだありません。`compose.yaml` は開発用で、本番の設定ではありません。
- パスワードを忘れたときの画面はありません。管理者がコマンド(`user:password`)で設定し直します。
- 通知はアプリの中だけで、メールは送りません。
- カレンダーへの反映は、カレンダー側が読みに来るまで遅れます。1日以上かかることがあります。
- カレンダーに出す予定の長さは、一律1時間です(期限は時刻だけ)。応募先を「終了」にすると、過去の予定もカレンダーから消えます。
- カレンダーへの反映(追加、変更、削除)を確かめたのは、Mac のカレンダーだけです。Google カレンダーは、公開環境ができてから確認します(Google のサーバーから手元の環境には届かないため)。
- 求人ページの読み取りは、実際の求人5件で試し、作者が見比べて誤りはありませんでした(2027年1月、Claude Haiku 5.5)。件数が少ないため、どの求人でも正しく読めるとは言えません。登録の前に、求人と見比べてください。
- 読み取りの回数は、デモが1人3回と全体で1日20回、登録した利用者が1日30回までです。同時に読み取れるのは、アプリ全体で2件までです。
- 書きかけの内容がある画面から、ブラウザの「戻る」で移るときは、確認が出ません。
- 動作を確かめたブラウザは Chromium 系だけです。Safari と Firefox は未確認です。
