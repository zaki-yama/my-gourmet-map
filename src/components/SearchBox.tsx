import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps'
import { useEffect, useRef, useState } from 'react'
import type { DraftShop } from '../types'

type Props = {
  onSelect: (draft: DraftShop) => void
  /** キーワード検索(Enter)の結果。地図に仮ピンとして表示する */
  onKeywordResults: (results: DraftShop[], query: string) => void
  /** 仮ピン表示中の検索キーワード(トリガーに表示する) */
  activeQuery: string
}

export function SearchBox({ onSelect, onKeywordResults, activeQuery }: Props) {
  const map = useMap()
  const places = useMapsLibrary('places')
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [searching, setSearching] = useState(false)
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

  // Enter(キーボードの「検索」)でキーワード検索し、結果を地図に仮ピン表示する
  const handleKeywordSearch = async () => {
    const query = input.trim()
    if (!places || !query || searching) return

    setSearching(true)
    try {
      const { places: results } = await places.Place.searchByText({
        textQuery: query,
        fields: ['displayName', 'formattedAddress', 'location', 'id'],
        locationBias: map?.getBounds() ?? undefined,
        language: 'ja',
        region: 'jp',
        maxResultCount: 15,
      })

      const drafts: DraftShop[] = results
        .filter((p) => p.location)
        .map((p) => ({
          position: { lat: p.location!.lat(), lng: p.location!.lng() },
          name: p.displayName ?? '',
          address: p.formattedAddress ?? null,
          googlePlaceId: p.id,
        }))

      if (drafts.length === 0) {
        window.alert(`「${query}」に一致する場所が見つかりませんでした`)
        return
      }

      if (map) {
        const bounds = new google.maps.LatLngBounds()
        drafts.forEach((d) => bounds.extend(d.position))
        map.fitBounds(bounds, 80)
      }
      close()
      onKeywordResults(drafts, query)
    } catch {
      window.alert('検索に失敗しました。時間をおいて再度お試しください。')
    } finally {
      setSearching(false)
    }
  }

  if (!open) {
    return (
      <div className="search-box">
        <button
          type="button"
          className="search-box-trigger"
          onClick={() => setOpen(true)}
        >
          🔍 {activeQuery || '店名・キーワードで検索'}
        </button>
      </div>
    )
  }

  return (
    <div className="search-overlay">
      <form
        className="search-overlay-header"
        onSubmit={(e) => {
          e.preventDefault()
          void handleKeywordSearch()
        }}
      >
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
          placeholder="店名・キーワードで検索"
          value={input}
          autoFocus
          enterKeyHint="search"
          onChange={(e) => setInput(e.target.value)}
        />
      </form>
      <ul className="search-overlay-results">
        {input.trim() && (
          <li>
            <button
              type="button"
              className="keyword-search-row"
              onClick={() => void handleKeywordSearch()}
              disabled={searching}
            >
              <span className="search-result-icon">🔍</span>
              <span className="search-result-texts">
                <span className="search-result-main">
                  {searching
                    ? '検索中…'
                    : `「${input.trim()}」を周辺で検索して地図に表示`}
                </span>
              </span>
            </button>
          </li>
        )}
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
