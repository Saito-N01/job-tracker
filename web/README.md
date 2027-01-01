# 画面(Next.js)

転職活動管理アプリの画面です。アプリの説明、起動方法、設計の理由は、[リポジトリのREADME](../README.md) にあります。

## 主なフォルダ

| 場所 | 内容 |
|---|---|
| [`src/app`](src/app) | URLごとのページ。`(app)` の中は、ログインが必要な画面 |
| [`src/components`](src/components) | 画面の部品。`ui` の中は、shadcn/ui から取り込んだもの |
| [`src/lib`](src/lib) | APIとの通信、日時や年収の表示、比較の計算など |
| [`src/test`](src/test) | テストで使う偽のAPIとデータ |
| [`e2e`](e2e) | 本物のブラウザで、アプリ全体を動かすテスト |

部品と計算のテストは、対象のファイルの隣に `*.test.ts(x)` として置いています。

読み始めるなら、APIから読み込む [`useApi.ts`](src/lib/useApi.ts) と、それを使う [`Home.tsx`](src/components/Home.tsx) がおすすめです。

## よく使うコマンド

アプリを起動した状態で、リポジトリのいちばん上のフォルダから実行します。

| 目的 | コマンド |
|---|---|
| テスト | `docker compose exec web npm test` |
| 書き方の検査 | `docker compose exec web npm run lint` |
| 型の検査 | `docker compose exec web npx tsc --noEmit` |

ブラウザを使うテストの手順は、[リポジトリのREADME](../README.md#テスト) にあります。
