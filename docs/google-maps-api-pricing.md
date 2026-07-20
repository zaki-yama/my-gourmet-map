# Google Maps Platform API 利用状況と料金

このアプリが実際に呼び出しているPlaces API (New) のSKUと料金をまとめる。

参考: https://developers.google.com/maps/billing-and-pricing/pricing#places-pricing

> **注意(ドル単価は未確定):** 同じ公式ページを複数回取得して突き合わせたところ、
> 「月間無料枠(件数)」は毎回一致したが、**「Cap - 100,000」の$単価は取得のたびに
> 異なる値が返ってきた**(例: Place Details Proが $13.60 だったり $17.00 だったりした)。
> ページがJSでレンダリングされるインタラクティブな料金表のため、取得結果をそのまま
> 信用できない。よって本ドキュメントでは**無料枠の件数のみ記載し、$単価は載せない**。
> 正確な単価・実際の請求額は必ず
> [Google Cloud ConsoleのAPI使用状況(SKU別実測)](https://console.cloud.google.com/google/maps-apis/metrics)
> か、上記の公式ページを直接開いて確認すること。
>
> また、Text Search / Place Detailsで「どのフィールド構成がどのSKUティアに該当するか」も
> 参照した公式ドキュメントの記述に食い違いがあり、下表のティア名は断定ではなく推定。

## 使用箇所と対応SKU

| SKU Name | 用途 | 月間無料枠 | 根拠 |
|---|---|---|---|
| Autocomplete Requests | `SearchBox.tsx`: キーワード入力中の候補取得(`AutocompleteSuggestion.fetchAutocompleteSuggestions`) | 10,000件/月 | [pricing#places-pricing](https://developers.google.com/maps/billing-and-pricing/pricing#places-pricing) |
| Places API Text Search (New) — Essentials(IDs Only)は不適用、`displayName`/`formattedAddress`/`location`を取得するため実質 **Pro** ティア扱いの可能性が高い(推定) | `SearchBox.tsx`: キーワード検索結果一覧 / `ImportScreen.tsx`: Google Takeout CSVの店名照合(`Place.searchByText`) | 5,000件/月(Pro想定) | [pricing#places-pricing](https://developers.google.com/maps/billing-and-pricing/pricing#places-pricing) / [Text Search field-mask doc](https://developers.google.com/maps/documentation/places/web-service/text-search) |
| Places API Place Details (New) — Basic — `displayName`/`formattedAddress`/`location`/`id`のみ。Essentials(10,000件無料)かProかは資料により記述が割れている | `SearchBox.tsx`: 検索結果選択後の詳細取得(`Place.fetchFields`) | 5,000〜10,000件/月(要検証) | [pricing#places-pricing](https://developers.google.com/maps/billing-and-pricing/pricing#places-pricing) / [Place Details field-mask doc](https://developers.google.com/maps/documentation/places/web-service/place-details) |
| Places API Place Details (New) — **Atmosphere Data** — 上記Basicに加え`photos`/`rating`/`userRatingCount`/`regularOpeningHours`(および`isOpen()`)を取得。Enterprise + Atmosphereティア相当(推定) | `MapScreen.tsx`: POIタップ時のプレビューカード(写真・評価・営業中/時間外の表示) | 1,000件/月 | [pricing#places-pricing](https://developers.google.com/maps/billing-and-pricing/pricing#places-pricing) |
| Places API Place Details Photos (SKU ID: `DCD1-FE97-8C71`) — `photo.getURI()` で実際に画像を取得する際に別課金される(メタデータ取得とは別SKU) | `MapScreen.tsx`: プレビューカードの写真表示 | 1,000件/月 | [pricing#places-pricing](https://developers.google.com/maps/billing-and-pricing/pricing#places-pricing) |

写真・評価・営業時間などの **Atmosphere Data** は、当初はコスト・外部遷移UXとの兼ね合いで見送っていたが、2026-07-20にPOIプレビューカードへ組み込んだ(経緯は開発ジャーナル参照)。Atmosphere Data相当のSKUは無料枠が1,000件/月とほかより少ない点は変わらず留意が必要。

## 個人利用での目安

上記いずれのSKUも無料枠は最低1,000件/月〜。個人が地図をタップ・検索する回数(せいぜい月数十〜数百件)であれば、通常の使い方では無料枠を超える可能性は低い。ただし正確な残り無料枠・実際の請求額は都度 Google Cloud Console で確認すること。
