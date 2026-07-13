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
  type DraftShop,
  type Genre,
  type ShopStatus,
  type ShopWithGenre,
} from '../types'
import { SearchBox } from './SearchBox'
import { ShopForm } from './ShopForm'

const TOKYO_STATION = { lat: 35.681236, lng: 139.767125 }
const DEFAULT_PIN_COLOR = '#9ca3af'

export function MapScreen() {
  const [shops, setShops] = useState<ShopWithGenre[]>([])
  const [genres, setGenres] = useState<Genre[]>([])
  const [draft, setDraft] = useState<DraftShop | null>(null)
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null)
  const [editingShop, setEditingShop] = useState<ShopWithGenre | null>(null)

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

  const closeAll = () => {
    setDraft(null)
    setSelectedShopId(null)
    setEditingShop(null)
  }

  const handleDelete = async (shop: ShopWithGenre) => {
    if (!window.confirm(`「${shop.name}」を削除しますか?`)) return
    const { error } = await supabase.from('shops').delete().eq('id', shop.id)
    if (error) {
      window.alert(`削除に失敗しました: ${error.message}`)
      return
    }
    closeAll()
    void loadData()
  }

  const selectedShop = shops.find((s) => s.id === selectedShopId)
  const formOpen = draft !== null || editingShop !== null

  return (
    <APIProvider apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY}>
      <Map
        style={{ width: '100%', height: '100%' }}
        mapId="DEMO_MAP_ID"
        defaultCenter={TOKYO_STATION}
        defaultZoom={14}
        gestureHandling="greedy"
        onClick={(e) => {
          closeAll()
          setDraft({ position: e.detail.latLng ?? TOKYO_STATION })
        }}
      >
        {shops.map((shop) => (
          <AdvancedMarker
            key={shop.id}
            position={{ lat: shop.lat, lng: shop.lng }}
            onClick={() => {
              closeAll()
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

        {draft && <AdvancedMarker position={draft.position} />}

        {selectedShop && !editingShop && (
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
                <span>{STATUS_LABELS[selectedShop.status as ShopStatus]}</span>
                {selectedShop.rating && (
                  <span> {'★'.repeat(selectedShop.rating)}</span>
                )}
              </div>
              {selectedShop.address && (
                <p className="shop-address">{selectedShop.address}</p>
              )}
              {selectedShop.memo && <p>{selectedShop.memo}</p>}
              <div className="shop-info-actions">
                <button
                  type="button"
                  className="text-button"
                  onClick={() => setEditingShop(selectedShop)}
                >
                  編集
                </button>
                <button
                  type="button"
                  className="text-button danger"
                  onClick={() => void handleDelete(selectedShop)}
                >
                  削除
                </button>
              </div>
            </div>
          </InfoWindow>
        )}
      </Map>

      <SearchBox
        onSelect={(d) => {
          closeAll()
          setDraft(d)
        }}
      />

      {formOpen && (
        <ShopForm
          key={editingShop?.id ?? draft?.googlePlaceId ?? 'draft'}
          draft={draft ?? undefined}
          editShop={editingShop ?? undefined}
          genres={genres}
          onSaved={() => {
            closeAll()
            void loadData()
          }}
          onCancel={closeAll}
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
