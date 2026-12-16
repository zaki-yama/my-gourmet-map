/**
 * Googleマップ公式のSearch Action URL形式。query_place_idで該当の場所を直接指定する
 * https://developers.google.com/maps/documentation/urls/get-started#search-action
 */
export function googleMapsSearchUrl(name: string, placeId: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}&query_place_id=${placeId}`
}

export function openInGoogleMaps(name: string, placeId: string) {
  window.open(googleMapsSearchUrl(name, placeId), '_blank', 'noopener')
}
