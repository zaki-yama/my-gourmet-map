import type { DraftShop } from '../types'

/** POIタップ時のプレビューカード用。Atmosphere Data(写真・評価・営業時間)を含む */
export type PlacePreview = DraftShop & {
  photoUrl: string | null
  rating: number | null
  userRatingCount: number | null
  openNow: boolean | null
}

/**
 * Place IDからプレビューカード用の情報を取得する。位置が取れなければ null。
 * 写真・評価・営業時間(Atmosphere Data)を含む。課金体系は docs/google-maps-api-pricing.md 参照
 */
export async function fetchPlacePreview(
  places: google.maps.PlacesLibrary,
  placeId: string,
): Promise<PlacePreview | null> {
  const place = new places.Place({ id: placeId, requestedLanguage: 'ja' })
  await place.fetchFields({
    fields: [
      'displayName',
      'formattedAddress',
      'location',
      'id',
      'photos',
      'rating',
      'userRatingCount',
      'regularOpeningHours',
    ],
  })
  if (!place.location) return null
  const openNow = (await place.isOpen()) ?? null
  return {
    position: { lat: place.location.lat(), lng: place.location.lng() },
    name: place.displayName ?? '',
    address: place.formattedAddress ?? null,
    googlePlaceId: place.id,
    photoUrl: place.photos?.[0]?.getURI({ maxWidth: 480 }) ?? null,
    rating: place.rating ?? null,
    userRatingCount: place.userRatingCount ?? null,
    openNow,
  }
}
