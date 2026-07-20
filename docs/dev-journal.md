# 開発日誌

技術調査のうえ実現した機能と、技術的に面白かった点の記録。
細かいUI変更は網羅しない(それはgit logの役割)。

---

## 2026-07-06 〜 07-11: 立ち上げ

### ホスティングは Cloudflare Pages ではなく Workers

当初Pagesを想定していたが、CloudflareはPagesを機能凍結し、新規プロジェクトには
Workers(static assets機能)を公式に推奨している。`@cloudflare/vite-plugin` +
`wrangler.jsonc` の `assets.not_found_handling: "single-page-application"` で
SPAのフォールバックも設定できる。

- https://developers.cloudflare.com/workers/static-assets/
- https://developers.cloudflare.com/pages/migrations/migrating-to-workers/

### Supabase の anon key はクライアントに埋めてよい

`VITE_SUPABASE_ANON_KEY` がバンドルに露出するのは設計どおり。セキュリティの
実体はRLS(Row Level Security)で、anon keyは「RLSの制約下でアクセスできる」
以上の権限を持たない。逆に service_role key は RLS をバイパスするので絶対に
クライアントに出してはいけない。

面白い点:

- RLSポリシーの `auth.uid()` は `(select auth.uid())` と書くと行ごとの再評価が
  initPlanにキャッシュされ、大きなテーブルで性能が桁で変わる(公式推奨パターン)
- Storageのアクセス制御も同じ仕組みで書ける。パスの先頭フォルダをユーザーIDに
  して `(storage.foldername(name))[1] = (select auth.uid())::text` とすると
  「自分のフォルダしか読み書きできない」プライベートバケットになる
- 二重登録防止は部分ユニークインデックス
  `unique (user_id, google_place_id) where google_place_id is not null` で行い、
  アプリ側は23505エラーを拾ってメッセージ表示するだけ

- https://supabase.com/docs/guides/api/api-keys
- https://supabase.com/docs/guides/troubleshooting/rls-performance-and-best-practices-Z5Jjny
- https://supabase.com/docs/guides/storage/security/access-control

### 認証は「Googleが本人確認、SupabaseがJWT発行」の分業

signInWithOAuth(google) でGoogleが本人確認 → SupabaseがJWTを発行し
auth.usersを作成 → 以後のリクエストはJWTの `auth.uid()` がRLSに流れる。
アプリ側は薄いクライアントで、認可ロジックを一切持たない。
個人専用アプリなので、初回ログイン後にSupabase側でサインアップを無効化した。

---

## 2026-07-13: MVP完成(検索・PWA)

### Places API (New) のオートコンプリートとセッショントークン

旧 `AutocompleteService` は非推奨で、新APIは
`AutocompleteSuggestion.fetchAutocompleteSuggestions()`。
課金上重要なのが**セッショントークン**: 入力開始〜Place詳細取得までを
1つのトークンでまとめると「セッション単位」の課金になり、
キーストロークごとの課金を避けられる。選択確定(fetchFields)でトークンを
破棄して次のセッションに備える、という使い方。

Place詳細は `fetchFields({ fields: [...] })` で取得フィールドを明示する
設計になっており、指定フィールドによって課金SKUが変わる。
必要最小限(displayName / formattedAddress / location / id)だけ要求する。

- https://developers.google.com/maps/documentation/javascript/place-autocomplete-data
- https://developers.google.com/maps/documentation/javascript/session-pricing

### PWA: 地図アプリでは「何をキャッシュしないか」が本体

vite-plugin-pwa (Workbox) の generateSW で自前アセットのみプリキャッシュし、
地図タイルやAPIレスポンスはキャッシュしない(タイルは膨大かつ規約上も
キャッシュに制限がある)。もう1つの落とし穴がOAuthで、SPAフォールバックが
認証コールバックURLを横取りしないよう `navigateFallbackDenylist: [/^\/auth/]`
を指定した。

---

## 2026-07-13〜14: 実機フィードバック反映

### 地図のPOIアイコンから直接登録する(placeId + event.stop())

「Googleマップに元々表示されている店アイコンをタップして、そのまま登録したい」
という要望。Maps JS APIでは、POIをクリックすると `IconMouseEvent` が飛んできて
`placeId` が入っている。さらに `event.stop()` を呼ぶとGoogle標準の
情報ウィンドウ表示を抑止できるので、代わりに自前の登録フォームを開ける。

@vis.gl/react-google-maps でも `Map` の `onClick` に渡る `MapMouseEvent` が
`detail.placeId` と `stop()` を持っており、そのまま実現できた。
placeIdから `new places.Place({ id })` → `fetchFields()` で店名・住所を引く。

副産物として「何もない場所のタップでは登録フォームを開かない」仕様に変更でき、
ダブルタップズーム等のジェスチャーとの誤反応も解消した。

- https://developers.google.com/maps/documentation/javascript/reference/map#IconMouseEvent
- https://developers.google.com/maps/documentation/javascript/examples/event-poi

### 店名がローマ字で登録される問題 → APIロード言語の固定

POIから登録すると「うどん 丸香」が「Udon Maruka」になる問題。原因はPlaces側
ではなく**Maps JS API自体のロード言語**が未指定でブラウザ設定に依存していた
こと。ローダーに `language=ja&region=JP` を渡すと、地図ラベルもPlace詳細の
`displayName` も日本語に揃う(vis.glでは `<APIProvider language="ja" region="JP">`)。
言語はAPIロード時に一度だけ決まる、という点がポイント。

- https://developers.google.com/maps/documentation/javascript/localization

### キーワード検索で地図に一括ピン表示(Text Search)

Googleマップ本家のように「ラーメン」で検索して周辺の店をまとめてピン表示する
機能。Places API (New) の `Place.searchByText()` を使い、`locationBias` に
現在の地図の `getBounds()` を渡すことで「いま見ている範囲の周辺」に結果を
寄せる。結果は仮ピン(青)として描画し、タップで登録フォームへ。
オートコンプリート(1件選択)とテキスト検索(一括表示)は別APIで、
課金体系も別。テキスト検索もfields指定で課金SKUが変わる。

- https://developers.google.com/maps/documentation/javascript/place-search

### ダブルタップ+スワイプのズーム: 実装→撤去の記録

ネイティブのGoogleマップにある「ダブルタップ後ホールドして上下ドラッグで
ズーム」ジェスチャーは、Maps JS APIの標準ジェスチャー(`gestureHandling`)には
存在しない。そこでcaptureフェーズのタッチイベントで自前実装した:

1. `map.getDiv()` に `addEventListener('touchstart', ..., { capture: true })`
2. 2回目のタップを検知したら `stopPropagation()` + `preventDefault()` で
   地図本体のパン処理に渡さない
3. `touchmove` のY移動量から `map.setZoom(startZoom + dy / 100)`
   (小数ズームには `isFractionalZoomEnabled` が必要)

**結果: 撤去。** 動きはするが、touchmoveごとに `setZoom()` を呼ぶ方式では
ネイティブアプリの描画パイプラインが行う連続ズームの滑らかさに遠く及ばず、
体験がむしろ悪化した。JS APIの外側からカメラを毎フレーム操作する構造的な
限界であり、代わりに標準アニメーション付きの＋/−ズームボタンを置いた。
「APIの境界の外で頑張るより、境界の内側のプリミティブ(標準ズーム)に寄せる」
という教訓。

- https://developers.google.com/maps/documentation/javascript/interaction

### そのほか実機で効いた小ネタ

- `touch-action: manipulation` でダブルタップによるページ拡大を抑止
  (地図以外のUI要素の誤操作防止)
- iPhoneのノッチ/Dynamic Island対応は `env(safe-area-inset-*)` +
  `viewport-fit=cover`。固定配置UI(検索バー、FAB、ボトムシート)すべてに必要
- 日付入力の `max`(未来日禁止)に使うローカル日付文字列は
  `toLocaleDateString('sv-SE')` が手軽(スウェーデン語ロケールがISO 8601形式)

## 2026-07-20: POIタップの導線とPlaces APIの課金判断

### POIタップ→いきなり登録ダイアログではなく軽量プレビューへ

「Googleのピンをタップしたら、いきなり登録フォームを出すのではなく、まず
店の情報を確認したい」という要望。登録フォームへの導線を一段挟み、
名前・住所のみ(`displayName`/`formattedAddress`/`location`。既存の
`fetchFields()` と同じ最小フィールド)を表示するプレビューカードにし、
そこから「店を登録」または「Googleマップで見る」を選べるようにした。

写真・評価・営業時間などのリッチな情報(Atmosphere Data)をアプリ内に
埋め込む案も検討したが、追加のPlaces API呼び出しが必要になり課金SKUが
上がる。個人利用の呼び出し頻度なら無料枠内に収まる可能性は高いものの、
確証が持てなかったため見送り、外部リンクで済ませる方を選んだ。
詳しい料金体系は `docs/google-maps-api-pricing.md` にまとめてある。

「Googleマップで見る」の遷移先は、`place_id` を検索クエリにそのまま
埋め込む形(`/maps/place/?q=place_id:...`)では「一致する検索結果が
見つかりません」と表示されて機能しなかった。正しくは公式の
Search Action URL形式で、`query`(表示用の店名など)と`query_place_id`
を両方渡す必要がある:

```
https://www.google.com/maps/search/?api=1&query=<店名>&query_place_id=<place_id>
```

- https://developers.google.com/maps/documentation/urls/get-started#search-action

### Places APIの課金SKUは、ドキュメントの記述だけでは断定しづらい

料金ページ・Text Search/Place Detailsのフィールドマスク説明ページを
横断的に調べたところ、同じフィールド構成(`displayName`/`formattedAddress`
/`location`)がどのSKUティア(Essentials/Pro)に属するかについて、ページ間
で記述の食い違いが見られた。ドキュメントの文面だけで請求額を断定するのは
危険で、実際の課金確認は
[Google Cloud ConsoleのAPI使用状況(SKU別実測)](https://console.cloud.google.com/google/maps-apis/metrics)
を見るのが確実、という教訓。
