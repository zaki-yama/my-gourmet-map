import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map,
  Pin,
} from '@vis.gl/react-google-maps'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  STATUS_LABELS,
  type Genre,
  type LatLng,
  type ShopWithGenre,
} from '../types'
import { ShopForm } from './ShopForm'

const TOKYO_STATION = { lat: 35.681236, lng: 139.767125 }
const DEFAULT_PIN_COLOR = '#9ca3af'

export function MapScreen() {
  const [shops, setShops] = useState<ShopWithGenre[]>([])
  const [genres, setGenres] = useState<Genre[]>([])
  const [draftPin, setDraftPin] = useState<LatLng | null>(null)
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    const [shopsRes, genresRes] = await Promise.all([
      supabase.from('shops').select('*, genres(*)'),
      supabase.from('genres').select('*').order('sort_order'),
    ])
    if (shopsRes.data) setShops(shopsRes.data)
    if (genresRes.data) setGenres(genresRes.data)
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const selectedShop = shops.find((s) => s.id === selectedShopId)

  return (
    <APIProvider apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY}>
      <Map
        style={{ width: '100%', height: '100%' }}
        mapId="DEMO_MAP_ID"
        defaultCenter={TOKYO_STATION}
        defaultZoom={14}
        gestureHandling="greedy"
        onClick={(e) => {
          setSelectedShopId(null)
          setDraftPin(e.detail.latLng)
        }}
      >
        {shops.map((shop) => (
          <AdvancedMarker
            key={shop.id}
            position={{ lat: shop.lat, lng: shop.lng }}
            onClick={() => {
              setDraftPin(null)
              setSelectedShopId(shop.id)
            }}
          >
            <Pin
              background={shop.genres?.color ?? DEFAULT_PIN_COLOR}
              borderColor="#fff"
              glyphColor="#fff"
              glyph={shop.status === 'visited' ? '★' : '☆'}
            />
          </AdvancedMarker>
        ))}

        {draftPin && <AdvancedMarker position={draftPin} />}

        {selectedShop && (
          <InfoWindow
            position={{ lat: selectedShop.lat, lng: selectedShop.lng }}
            pixelOffset={[0, -36]}
            onCloseClick={() => setSelectedShopId(null)}
          >
            <div className="shop-info">
              <strong>{selectedShop.name}</strong>
              <div>
                {selectedShop.genres && (
                  <span
                    className="genre-chip"
                    style={{ background: selectedShop.genres.color }}
                  >
                    {selectedShop.genres.name}
                  </span>
                )}
                <span>{STATUS_LABELS[selectedShop.status as 'want_to_go' | 'visited']}</span>
                {selectedShop.rating && <span> {'★'.repeat(selectedShop.rating)}</span>}
              </div>
              {selectedShop.memo && <p>{selectedShop.memo}</p>}
            </div>
          </InfoWindow>
        )}
      </Map>

      {draftPin && (
        <ShopForm
          position={draftPin}
          genres={genres}
          onSaved={() => {
            setDraftPin(null)
            void loadData()
          }}
          onCancel={() => setDraftPin(null)}
        />
      )}

      <button
        type="button"
        className="signout-button"
        onClick={() => void supabase.auth.signOut()}
      >
        ログアウト
      </button>
    </APIProvider>
  )
}
