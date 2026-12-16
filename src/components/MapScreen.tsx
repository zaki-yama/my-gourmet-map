import {
  AdvancedMarker,
  APIProvider,
  Map,
  Pin,
  useMapsLibrary,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps'
import { useState } from 'react'
import { useLatestShopPhotoUrl } from '../hooks/useLatestShopPhotoUrl'
import { useShopsAndGenres } from '../hooks/useShopsAndGenres'
import { useUserLocation } from '../hooks/useUserLocation'
import { fetchPlacePreview, type PlacePreview } from '../lib/places'
import { deleteShopWithPhotos, filterShops } from '../lib/shops'
import type { DraftShop, LatLng, ShopWithGenre } from '../types'
import {
  FilterBar,
  type GenreFilter,
  type RatingFilter,
  type StatusFilter,
} from './FilterBar'
import { ImportScreen } from './ImportScreen'
import { AppMenu } from './map/AppMenu'
import { FocusOnPosition } from './map/FocusOnPosition'
import { MapControls } from './map/MapControls'
import { PanTo } from './map/PanTo'
import { PlacePreviewWindow } from './map/PlacePreviewWindow'
import { SearchHits } from './map/SearchHits'
import { ShopInfoWindow } from './map/ShopInfoWindow'
import { ShopMarker } from './map/ShopMarker'
import { SearchBox } from './SearchBox'
import { ShopDetail } from './ShopDetail'
import { ShopForm } from './ShopForm'
import { ShopList } from './ShopList'

const TOKYO_STATION = { lat: 35.681236, lng: 139.767125 }

export function MapScreen() {
  return (
    <APIProvider
      apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY}
      language="ja"
      region="JP"
      version="beta" // Place.isOpen() はbetaチャンネルでのみ利用可能
    >
      <MapScreenContent />
    </APIProvider>
  )
}

function MapScreenContent() {
  const places = useMapsLibrary('places')
  const { shops, genres, reload } = useShopsAndGenres()
  const [draft, setDraft] = useState<DraftShop | null>(null)
  const [placePreview, setPlacePreview] = useState<PlacePreview | null>(null)
  const [selectedShopId, setSelectedShopId] = useState<string | null>(null)
  const [editingShop, setEditingShop] = useState<ShopWithGenre | null>(null)
  const [detailShopId, setDetailShopId] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [genreFilter, setGenreFilter] = useState<GenreFilter>('all')
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>('all')
  const [view, setView] = useState<'map' | 'list'>('map')
  const [panTarget, setPanTarget] = useState<LatLng | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [searchResults, setSearchResults] = useState<DraftShop[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const infoPhotoUrl = useLatestShopPhotoUrl(selectedShopId)
  const { userPos, locate } = useUserLocation(setPanTarget)

  const reloadData = () => void reload()

  const closeAll = () => {
    setDraft(null)
    setPlacePreview(null)
    setSelectedShopId(null)
    setEditingShop(null)
    setDetailShopId(null)
  }

  const handleDelete = async (shop: ShopWithGenre) => {
    if (!window.confirm(`「${shop.name}」を削除しますか?`)) return

    const error = await deleteShopWithPhotos(shop.id)
    if (error) {
      window.alert(`削除に失敗しました: ${error.message}`)
      return
    }
    closeAll()
    reloadData()
  }

  // 地図上のPOI(お店アイコン)タップ時のみ軽量プレビューを開く。
  // 何もない場所のタップはダブルタップズーム等の誤操作になりやすいため何もしない
  const handleMapClick = (e: MapMouseEvent) => {
    closeAll()
    const placeId = e.detail.placeId
    if (!placeId || !places) return
    e.stop() // Googleマップ標準のPOI情報ウィンドウを抑止
    void (async () => {
      const preview = await fetchPlacePreview(places, placeId)
      if (preview) setPlacePreview(preview)
    })()
  }

  const filteredShops = filterShops(shops, {
    status: statusFilter,
    genre: genreFilter,
    rating: ratingFilter,
  })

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
        {/* 登録・編集フォームで対象の店が隠れないよう地図を寄せる */}
        <FocusOnPosition
          target={
            draft?.position ??
            (editingShop ? { lat: editingShop.lat, lng: editingShop.lng } : null)
          }
          panelSelector=".shop-form"
        />

        {userPos && (
          <AdvancedMarker position={userPos} zIndex={5}>
            <div className="user-location-dot" />
          </AdvancedMarker>
        )}

        {/* キーワード検索の仮ピン(タップで登録フォームを開く) */}
        {searchResults.map((r) => (
          <AdvancedMarker
            key={r.googlePlaceId}
            position={r.position}
            onClick={() => {
              closeAll()
              setDraft(r)
            }}
          >
            <Pin background="#3b82f6" borderColor="#fff" glyphColor="#fff" />
          </AdvancedMarker>
        ))}

        {filteredShops.map((shop) => (
          <ShopMarker
            key={shop.id}
            shop={shop}
            onClick={() => {
              closeAll()
              setSelectedShopId(shop.id)
            }}
          />
        ))}

        {draft && <AdvancedMarker position={draft.position} />}

        {placePreview && (
          <PlacePreviewWindow
            preview={placePreview}
            onClose={() => setPlacePreview(null)}
            onRegister={() => {
              setDraft(placePreview)
              setPlacePreview(null)
            }}
          />
        )}

        {selectedShop && !editingShop && (
          <ShopInfoWindow
            shop={selectedShop}
            photoUrl={infoPhotoUrl}
            onClose={() => setSelectedShopId(null)}
            onOpenDetail={() => {
              setSelectedShopId(null)
              setDetailShopId(selectedShop.id)
            }}
            onEdit={() => setEditingShop(selectedShop)}
            onDelete={() => void handleDelete(selectedShop)}
          />
        )}
      </Map>

      <SearchBox
        onSelect={(d) => {
          closeAll()
          setView('map')
          setDraft(d)
        }}
        onKeywordResults={(results, query) => {
          closeAll()
          setView('map')
          setSearchResults(results)
          setSearchQuery(query)
        }}
        activeQuery={searchQuery}
      />

      <AppMenu
        onOpenImport={() => {
          closeAll()
          setImportOpen(true)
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
        onGenresChanged={reloadData}
      />

      {view === 'map' && searchResults.length > 0 && (
        <SearchHits
          query={searchQuery}
          count={searchResults.length}
          onClear={() => {
            setSearchResults([])
            setSearchQuery('')
          }}
        />
      )}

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

      {importOpen && (
        <ImportScreen
          genres={genres}
          existingPlaceIds={
            new Set(
              shops
                .map((s) => s.google_place_id)
                .filter((id): id is string => id !== null),
            )
          }
          onGenresChanged={reloadData}
          onClose={() => setImportOpen(false)}
          onImported={reloadData}
        />
      )}

      {detailShop && (
        <ShopDetail
          shop={detailShop}
          onClose={() => setDetailShopId(null)}
          onChanged={reloadData}
        />
      )}

      {formOpen && (
        <ShopForm
          key={editingShop?.id ?? draft?.googlePlaceId ?? 'draft'}
          draft={draft ?? undefined}
          editShop={editingShop ?? undefined}
          genres={genres}
          onGenresChanged={reloadData}
          onSaved={() => {
            closeAll()
            reloadData()
          }}
          onCancel={closeAll}
        />
      )}

      {view === 'map' && <MapControls onLocate={locate} />}

      <button
        type="button"
        className="view-toggle"
        onClick={() => setView(view === 'map' ? 'list' : 'map')}
      >
        {view === 'map' ? '☰ リスト' : '🗺 地図'}
      </button>
    </>
  )
}
