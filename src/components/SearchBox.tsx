import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps'
import { useEffect, useRef, useState } from 'react'
import type { DraftShop } from '../types'

type Props = {
  onSelect: (draft: DraftShop) => void
}

export function SearchBox({ onSelect }: Props) {
  const map = useMap()
  const places = useMapsLibrary('places')
  const [input, setInput] = useState('')
  const [suggestions, setSuggestions] = useState<
    google.maps.places.AutocompleteSuggestion[]
  >([])
  // 入力開始〜選択までを1セッションにまとめると課金が安くなる
  const sessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null)

  useEffect(() => {
    if (!places) return
    if (!input.trim()) {
      setSuggestions([])
      return
    }

    const timer = setTimeout(() => {
      sessionTokenRef.current ??= new places.AutocompleteSessionToken()
      places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input,
        sessionToken: sessionTokenRef.current,
        language: 'ja',
        region: 'jp',
        locationBias: map?.getCenter() ?? undefined,
      })
        .then(({ suggestions }) => setSuggestions(suggestions))
        .catch(() => setSuggestions([]))
    }, 300)

    return () => clearTimeout(timer)
  }, [input, places, map])

  const handleSelect = async (
    suggestion: google.maps.places.AutocompleteSuggestion,
  ) => {
    const place = suggestion.placePrediction?.toPlace()
    if (!place) return

    await place.fetchFields({
      fields: ['displayName', 'formattedAddress', 'location', 'id'],
    })
    if (!place.location) return

    sessionTokenRef.current = null
    setInput('')
    setSuggestions([])

    map?.panTo(place.location)
    map?.setZoom(17)

    onSelect({
      position: { lat: place.location.lat(), lng: place.location.lng() },
      name: place.displayName ?? '',
      address: place.formattedAddress ?? null,
      googlePlaceId: place.id,
    })
  }

  return (
    <div className="search-box">
      <input
        type="search"
        placeholder="店名で検索"
        value={input}
        onChange={(e) => setInput(e.target.value)}
      />
      {suggestions.length > 0 && (
        <ul className="search-results">
          {suggestions.map((s, i) => (
            <li key={s.placePrediction?.placeId ?? i}>
              <button type="button" onClick={() => void handleSelect(s)}>
                {s.placePrediction?.text.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
