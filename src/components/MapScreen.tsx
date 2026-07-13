import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map,
  Pin,
  useMap,
  useMapsLibrary,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps'
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  STATUS_LABELS,
  type DraftShop,
  type Genre,
  type LatLng,
  type ShopStatus,
  type ShopWithGenre,
} from '../types'
import {
  FilterBar,
  type GenreFilter,
  type RatingFilter,
  type StatusFilter,
} from './FilterBar'
import { SearchBox } from './SearchBox'
import { ShopDetail } from './ShopDetail'
import { ShopForm } from './ShopForm'
import { ShopList } from './ShopList'

const TOKYO_STATION = { lat: 35.681236, lng: 139.767125 }
const DEFAULT_PIN_COLOR = '#9ca3af'

/** リストから選んだ店へ地図を移動させるためのヘルパー */
function PanTo({ target }: { target: LatLng | null }) {
  const map = useMap()
  useEffect(() => {
    if (map && target) {
      map.panTo(target)
      if ((map.getZoom() ?? 0) < 16) map.setZoom(16)
    }
  }, [map, target])
  return null
}

export function MapScreen() {
  return (
    <APIProvider
      apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY}
      language="ja"
      region="JP"
    >
      <MapScreenContent />
    </APIProvider>
  )
}

function MapScreenContent() {
  const places = useMapsLibrary('places')
  const [shops, setShops] = useState<ShopWithGenre[]>([])
  const [genres, setGenres] = useState<Genre[]>([])
  const [draft, setDraft] = useState<DraftShop | null>(null)
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null)
  const [editingShop, setEditingShop] = useState<ShopWithGenre | null>(null)
  const [detailShopId, setDetailShopId] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [genreFilter, setGenreFilter] = useState<GenreFilter>('all')
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>('all')
  const [view, setView] = useState<'map' | 'list'>('map')
  const [panTarget, setPanTarget] = useState<LatLng | null>(null)

  const loadData = useCallback(async () => {
    const [shopsRes, genresRes] = await Promise.all([
      supabase
        .from('shops')
        .select('*, genres(*)')
        .order('created_at', { ascending: false }),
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
    setDetailShopId(null)
  }

  const handleDelete = async (shop: ShopWithGenre) => {
    if (!window.confirm(`「${shop.name}」を削除しますか?`)) return

    // Storage上の写真はDBのカスケード削除では消えないため先に消す
    const { data: photoRows } = await supabase
      .from('photos')
      .select('storage_path')
      .eq('shop_id', shop.id)
    if (photoRows && photoRows.length > 0) {
      await supabase.storage
        .from('photos')
        .remove(photoRows.map((p) => p.storage_path))
    }

    const { error } = await supabase.from('shops').delete().eq('id', shop.id)
    if (error) {
      window.alert(`削除に失敗しました: ${error.message}`)
      return
    }
    closeAll()
    void loadData()
  }

  // 地図上のPOI(お店アイコン)タップ時のみ登録フォームを開く。
  // 何もない場所のタップはダブルタップズーム等の誤操作になりやすいため何もしない
  const handleMapClick = (e: MapMouseEvent) => {
    closeAll()
    const placeId = e.detail.placeId
    if (!placeId || !places) return
    e.stop() // Googleマップ標準のPOI情報ウィンドウを抑止
    void (async () => {
      const place = new places.Place({ id: placeId, requestedLanguage: 'ja' })
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location', 'id'],
      })
      if (!place.location) return
      setDraft({
        position: { lat: place.location.lat(), lng: place.location.lng() },
        name: place.displayName ?? '',
        address: place.formattedAddress ?? null,
        googlePlaceId: place.id,
      })
    })()
  }

  const filteredShops = shops.filter(
    (s) =>
      (statusFilter === 'all' || s.status === statusFilter) &&
      (genreFilter === 'all' || s.genre_id === genreFilter) &&
      (ratingFilter === 'all' || (s.rating ?? 0) >= ratingFilter),
  )

  const selectedShop = shops.find((s) => s.id === selectedShopId)
  const detailShop = shops.find((s) => s.id === detailShopId)
  const formOpen = draft !== null || editingShop !== null

  return (
    <>
      <Map
        style={{ width: '100%', height: '100%' }}
        mapId="DEMO_MAP_ID"
        defaultCenter={TOKYO_STATION}
        defaultZoom={14}
        gestureHandling="greedy"
        onClick={handleMapClick}
      >
        <PanTo target={panTarget} />

        {filteredShops.map((shop) => (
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
                  onClick={() => {
                    setSelectedShopId(null)
                    setDetailShopId(selectedShop.id)
                  }}
                >
                  記録・写真
                </button>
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
          setView('map')
          setDraft(d)
        }}
      />

      <FilterBar
        genres={genres}
        statusFilter={statusFilter}
        genreFilter={genreFilter}
        ratingFilter={ratingFilter}
        onChangeStatus={setStatusFilter}
        onChangeGenre={setGenreFilter}
        onChangeRating={setRatingFilter}
      />

      {view === 'list' && (
        <ShopList
          shops={filteredShops}
          onSelect={(shop) => {
            setView('map')
            setSelectedShopId(shop.id)
            setPanTarget({ lat: shop.lat, lng: shop.lng })
          }}
        />
      )}

      {detailShop && (
        <ShopDetail
          shop={detailShop}
          onClose={() => setDetailShopId(null)}
          onChanged={() => void loadData()}
        />
      )}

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
        className="view-toggle"
        onClick={() => setView(view === 'map' ? 'list' : 'map')}
      >
        {view === 'map' ? '☰ リスト' : '🗺 地図'}
      </button>

      <button
        type="button"
        className="signout-button"
        onClick={() => void supabase.auth.signOut()}
      >
        ログアウト
      </button>
    </>
  )
}
