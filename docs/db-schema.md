# DBスキーマ設計

マイグレーションの実体: `supabase/migrations/`

## ER概要

```
auth.users (Supabase管理)
  └─ genres   ジャンルマスタ(ユーザーが自由に追加・編集、ピンの色も持つ)
  └─ shops    店(ジャンル・ステータス・評価・メモ・座標)
       └─ visits  訪問履歴(1店舗に複数回、日付+メモ)
       └─ photos  写真メタデータ(実体はStorageの'photos'バケット)
```

## テーブル

### genres
| カラム | 型 | 説明 |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | 所有者。default auth.uid() |
| name | text | ジャンル名。(user_id, name)でユニーク |
| color | text | 地図ピンの色 (hex) |
| sort_order | integer | 表示順 |

### shops
| カラム | 型 | 説明 |
|---|---|---|
| id | uuid | PK |
| user_id | uuid | 所有者 |
| genre_id | uuid | ジャンル。削除時はnull化 |
| name / address | text | 店名・住所 |
| lat / lng | double precision | 座標。MVPでは件数が少ないためPostGISは使わず単純カラム |
| google_place_id | text | 検索経由の登録時のみ。 (user_id, google_place_id)で部分ユニーク(二重登録防止) |
| status | text | 'want_to_go' / 'visited' |
| rating | smallint | 星1〜5。未評価はnull |
| memo | text | 自由メモ |

### visits
1店舗に対して複数の訪問を記録。`visited_on`(date) + `memo`。

### photos
Storageのオブジェクトパス(`{user_id}/{shop_id}/{uuid}.jpg`)を保持するメタデータ。
店全体の写真(`visit_id` null)と特定の訪問の写真の両方に対応。

## セキュリティ(RLS)

- 全テーブルでRLS有効。`user_id = auth.uid()` の行のみ全操作可能(anon keyだけでは何も読み書きできない)
- Storageの`photos`バケットは非公開。パス先頭フォルダが自分の`user_id`のオブジェクトのみ操作可能
- `service_role`キーは使わない(クライアントに置かない)

## 設計メモ

- **statusとvisitsの関係**: 「行った」フラグはstatusで明示管理。訪問日を記録しなくても「行った」にできる
- **PostGIS不採用**: 個人利用で店舗数は高々数百件。全件取得してクライアント側でフィルタする方が シンプル。距離検索が必要になったら追加を検討
