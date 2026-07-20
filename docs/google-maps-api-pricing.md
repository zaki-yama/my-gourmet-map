# Google Maps Platform API 利用状況と料金

このアプリが実際に呼び出しているPlaces API (New) のSKUと料金をまとめる。

参考: https://developers.google.com/maps/billing-and-pricing/pricing#places-pricing

> **注意:** 表中の「Cap - 100,000」列はGoogle公式ページのスクレイピング結果を元にしており、
> 特にText Search / Place Detailsがどのフィールド構成でどのSKUティアに該当するかは
> 参照した公式ドキュメントの記述に一部食い違いがあり、断定はできていない。
> 実際の請求額は [Google Cloud Console](https://console.cloud.google.com/google/maps-apis/metrics) の
> API使用状況(SKU別の実測)で確認するのが最も確実。

## 使用箇所と対応SKU

| SKU Name | 用途 | 月間無料枠 | Cap - 100,000 | 根拠 |
|---|---|---|---|---|
| Autocomplete Requests | `SearchBox.tsx`: キーワード入力中の候補取得(`AutocompleteSuggestion.fetchAutocompleteSuggestions`) | 10,000件/月 | $2.83 / 1,000件 | [pricing#places-pricing](https://developers.google.com/maps/billing-and-pricing/pricing#places-pricing) |
| Places API Text Search (New) — Essentials(IDs Only) は不適用、`displayName`/`formattedAddress`/`location`を取得するため実質 **Pro** ティア扱いの可能性が高い | `SearchBox.tsx`: キーワード検索結果一覧 / `ImportScreen.tsx`: Google Takeout CSVの店名照合(`Place.searchByText`) | (Pro想定) 5,000件/月 | $13.60 / 1,000件(要検証) | [pricing#places-pricing](https://developers.google.com/maps/billing-and-pricing/pricing#places-pricing) / [Text Search field-mask doc](https://developers.google.com/maps/documentation/places/web-service/text-search) |
| Places API Place Details (New) — Basic — `displayName`/`formattedAddress`/`location`/`id`のみ。Essentials(10,000件無料)かProかは資料により記述が割れている | `SearchBox.tsx`: 検索結果選択後の詳細取得(`Place.fetchFields`) | 5,000〜10,000件/月(要検証) | $13.60〜$16.00 / 1,000件(要検証) | [pricing#places-pricing](https://developers.google.com/maps/billing-and-pricing/pricing#places-pricing) / [Place Details field-mask doc](https://developers.google.com/maps/documentation/places/web-service/place-details) |
| Places API Place Details (New) — **Atmosphere Data** — 上記Basicに加え`photos`/`rating`/`userRatingCount`/`regularOpeningHours`(および`isOpen()`)を取得。Enterprise + Atmosphereティア相当 | `MapScreen.tsx`: POIタップ時のプレビューカード(写真・評価・営業中/時間外の表示) | 1,000件/月 | $20.00 / 1,000件(要検証) | [pricing#places-pricing](https://developers.google.com/maps/billing-and-pricing/pricing#places-pricing) |
| Places API Place Details Photos — `photo.getURI()` で実際に画像を取得する際に別課金される可能性が高い(メタデータ取得とは別SKU) | `MapScreen.tsx`: プレビューカードの写真表示 | 1,000件/月(未検証) | 未確認 | [pricing#places-pricing](https://developers.google.com/maps/billing-and-pricing/pricing#places-pricing) |

写真・評価・営業時間などの **Atmosphere Data** は、当初はコスト・外部遷移UXとの兼ね合いで見送っていたが、2026-07-20にPOIプレビューカードへ組み込んだ(経緯は開発ジャーナル参照)。Atmosphere Data相当のSKUは無料枠が1,000件/月とかなり少なく、単価もBasicの約5倍になる点は変わらず留意が必要。

## 個人利用での目安

上記いずれのSKUも無料枠は最低1,000件/月〜。個人が地図をタップ・検索する回数(せいぜい月数十〜数百件)であれば、通常の使い方では無料枠を超える可能性は低い。ただし正確な残り無料枠・実際の請求額は都度 Google Cloud Console で確認すること。
