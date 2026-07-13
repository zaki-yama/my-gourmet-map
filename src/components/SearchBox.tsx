import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps'
import { useEffect, useRef, useState } from 'react'
import type { DraftShop } from '../types'

type Props = {
  onSelect: (draft: DraftShop) => void
}

export function SearchBox({ onSelect }: Props) {
  const map = useMap()
  const places = useMapsLibrary('places')
  const [open, setOpen] = useState(false)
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

  const close = () => {
    setOpen(false)
    setInput('')
    setSuggestions([])
  }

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
    close()

    map?.panTo(place.location)
    map?.setZoom(17)

    onSelect({
      position: { lat: place.location.lat(), lng: place.location.lng() },
      name: place.displayName ?? '',
      address: place.formattedAddress ?? null,
      googlePlaceId: place.id,
    })
  }

  if (!open) {
    return (
      <div className="search-box">
        <button
          type="button"
          className="search-box-trigger"
          onClick={() => setOpen(true)}
        >
          🔍 店名で検索
        </button>
      </div>
    )
  }

  return (
    <div className="search-overlay">
      <div className="search-overlay-header">
        <button
          type="button"
          className="search-back-button"
          aria-label="検索を閉じる"
          onClick={close}
        >
          ←
        </button>
        <input
          type="search"
          placeholder="店名で検索"
          value={input}
          autoFocus
          onChange={(e) => setInput(e.target.value)}
        />
      </div>
      <ul className="search-overlay-results">
        {suggestions.map((s, i) => (
          <li key={s.placePrediction?.placeId ?? i}>
            <button type="button" onClick={() => void handleSelect(s)}>
              <span className="search-result-icon">📍</span>
              <span className="search-result-texts">
                <span className="search-result-main">
                  {s.placePrediction?.mainText?.text ??
                    s.placePrediction?.text.text}
                </span>
                {s.placePrediction?.secondaryText?.text && (
                  <span className="search-result-secondary">
                    {s.placePrediction.secondaryText.text}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
