# My Gourmet Map

「行きたい店」「行った店」をジャンル別に記録する、自分専用のグルメマップ PWA。
Google マップ風の UI で、スマホから店を登録・絞り込み・振り返りできる。

## 主な機能

- 店名・キーワード検索、または地図上の POI(お店アイコン)タップから店を登録
- ジャンル(親子 2 階層・絵文字ピン)、ステータス(行きたい/行った)、自分の評価で分類
- メモ・写真・訪問履歴の記録
- ジャンル/ステータス/評価でのフィルタ、地図表示とリスト表示の切り替え
- Google マップの保存リスト(Google Takeout CSV)からの一括取り込み
- Google ログイン(シングルユーザー)

## 技術スタック

| 領域 | 使っているもの |
| --- | --- |
| フロントエンド | Vite + React 19 + TypeScript、vite-plugin-pwa |
| 地図 | Google Maps JavaScript API + Places API (New)、[@vis.gl/react-google-maps](https://visgl.github.io/react-google-maps/)(beta チャンネル) |
| バックエンド | Supabase(Postgres + RLS、Auth: Google OAuth、Storage: 非公開バケット `photos`) |
| ホスティング | Cloudflare Workers(static assets) |
| ツール | pnpm、oxlint、GitHub Actions |

## セットアップ

前提: Node.js 22 以上、pnpm 10。

```sh
pnpm install
cp .env.example .env   # 各値を設定する
pnpm dev
```

`.env` に設定する値:

| 変数 | 内容 |
| --- | --- |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` | Supabase プロジェクトの Settings > API から取得 |
| `VITE_GOOGLE_MAPS_API_KEY` | Maps JavaScript API と Places API (New) を有効化したキー。HTTP リファラー制限をかける |

`VITE_` 付きの値はクライアントにバンドルされる。anon key の露出は設計どおりで、アクセス制御は RLS が担う(service_role key は絶対に入れないこと)。

### データベース

スキーマは `supabase/migrations/` にある。Supabase CLI でリモートに適用する。

```sh
pnpm exec supabase link --project-ref <project-ref>
pnpm exec supabase db push
```

型定義 `src/lib/database.types.ts` はスキーマ変更時に再生成する。

```sh
pnpm exec supabase gen types typescript --linked > src/lib/database.types.ts
```

## スクリプト

| コマンド | 内容 |
| --- | --- |
| `pnpm dev` | 開発サーバー起動 |
| `pnpm build` | 型チェック(`tsc -b`)+ 本番ビルド |
| `pnpm lint` | oxlint |
| `pnpm preview` | ビルド結果のプレビュー |
| `pnpm deploy` | ビルドして Cloudflare Workers に手動デプロイ(wrangler) |

PR と `main` への push では GitHub Actions(`.github/workflows/ci.yml`)が型チェック・lint・ビルドを実行する。

## デプロイ

Cloudflare の Git 連携(Workers Builds)でデプロイする。

- **本番**: `main` への push(PR のマージ)で自動ビルド・デプロイ
- **プレビュー**: `main` 以外のブランチへの push で Worker Preview を作成し、PR にプレビュー URL がコメントされる。接続先の Supabase は本番と同じなので、プレビューで登録したデータも本番に残る

ビルド設定はダッシュボードの Workers & Pages > my-gourmet-map > Settings > Build で行う。

- ビルドコマンド: `pnpm build`
- `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` / `VITE_GOOGLE_MAPS_API_KEY` はビルド時に埋め込まれるため、Build の Variables and secrets に `.env` と同じ値を登録する
- Branch control の「Enable Preview Builds」を有効にする

プレビューでログインと地図を使うには、プレビューのドメインを Supabase の Redirect URLs と Google Maps API キーのリファラー制限に追加しておく。

## ディレクトリ構成

```
src/
  components/        画面・UI コンポーネント
    MapScreen.tsx    メイン画面(地図・リスト・各種ダイアログの状態を持つ)
    map/             地図まわりの部品(ピン、吹き出し、メニュー、操作ボタンなど)
  hooks/             データ取得・現在地などのカスタムフック
  lib/               Supabase クライアント、Places API・店データの処理、DB 型定義
  types.ts           アプリ共通の型と定数
supabase/            Supabase CLI の設定とマイグレーション
docs/                設計ドキュメント
```

## ドキュメント

- [docs/requirements.md](docs/requirements.md): 要件定義・技術スタック
- [docs/db-schema.md](docs/db-schema.md): DB スキーマと RLS
- [docs/google-maps-api-pricing.md](docs/google-maps-api-pricing.md): Google Maps Platform の利用 API と料金
- [docs/dev-journal.md](docs/dev-journal.md): 開発日誌(設計判断とハマりどころ)
