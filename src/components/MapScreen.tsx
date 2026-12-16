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
  DEFAULT_PIN_COLOR,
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
import { FocusOnPosition } from './FocusOnPosition'
import { ImportScreen } from './ImportScreen'
import { SearchBox } from './SearchBox'
import { ShopDetail } from './ShopDetail'
import { ShopForm } from './ShopForm'
import { ShopList } from './ShopList'

const TOKYO_STATION = { lat: 35.681236, lng: 139.767125 }

/** POIタップ時のプレビューカード用。Atmosphere Data(写真・評価・営業時間)を含む */
type PlacePreview = DraftShop & {
  photoUrl: string | null
  rating: number | null
  userRatingCount: number | null
  openNow: boolean | null
}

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
      version="beta" // Place.isOpen() はbetaチャンネルでのみ利用可能
    >
      <MapScreenContent />
    </APIProvider>
  )
}

function MapScreenContent() {
  const map = useMap()
  const places = useMapsLibrary('places')
  const [shops, setShops] = useState<ShopWithGenre[]>([])
  const [genres, setGenres] = useState<Genre[]>([])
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
  const [menuOpen, setMenuOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [userPos, setUserPos] = useState<LatLng | null>(null)
  const [searchResults, setSearchResults] = useState<DraftShop[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [infoPhotoUrl, setInfoPhotoUrl] = useState<string | null>(null)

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

  // 吹き出しのヘッダー画像用に、選択中の店の最新写真の署名付きURLを取る
  useEffect(() => {
    setInfoPhotoUrl(null)
    if (!selectedShopId) return
    let cancelled = false
    void (async () => {
      const { data } = await supabase
        .from('photos')
        .select('storage_path')
        .eq('shop_id', selectedShopId)
        .order('created_at', { ascending: false })
        .limit(1)
      const path = data?.[0]?.storage_path
      if (!path || cancelled) return
      const { data: signed } = await supabase.storage
        .from('photos')
        .createSignedUrl(path, 3600)
      if (!cancelled && signed) setInfoPhotoUrl(signed.signedUrl)
    })()
    return () => {
      cancelled = true
    }
  }, [selectedShopId])

  const closeAll = () => {
    setDraft(null)
    setPlacePreview(null)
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

  // 地図上のPOI(お店アイコン)タップ時のみ軽量プレビューを開く。
  // 何もない場所のタップはダブルタップズーム等の誤操作になりやすいため何もしない
  const handleMapClick = (e: MapMouseEvent) => {
    closeAll()
    const placeId = e.detail.placeId
    if (!placeId || !places) return
    e.stop() // Googleマップ標準のPOI情報ウィンドウを抑止
    void (async () => {
      // 写真・評価・営業時間(Atmosphere Data)を含む。課金体系は docs/google-maps-api-pricing.md 参照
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
      if (!place.location) return
      const openNow = (await place.isOpen()) ?? null
      setPlacePreview({
        position: { lat: place.location.lat(), lng: place.location.lng() },
        name: place.displayName ?? '',
        address: place.formattedAddress ?? null,
        googlePlaceId: place.id,
        photoUrl: place.photos?.[0]?.getURI({ maxWidth: 480 }) ?? null,
        rating: place.rating ?? null,
        userRatingCount: place.userRatingCount ?? null,
        openNow,
      })
    })()
  }

  const zoomBy = (delta: number) => {
    if (!map) return
    map.setZoom(Math.round(map.getZoom() ?? 14) + delta)
  }

  const handleLocate = () => {
    if (!navigator.geolocation) {
      window.alert('この端末では位置情報を利用できません')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setUserPos(p)
        setPanTarget(p)
      },
      () =>
        window.alert(
          '現在地を取得できませんでした。位置情報の許可を確認してください。',
        ),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const filteredShops = shops.filter(
    (s) =>
      (statusFilter === 'all' || s.status === statusFilter) &&
      (genreFilter === 'all' ||
        (genreFilter === 'none' ? s.genre_id === null : s.genre_id === genreFilter)) &&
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
          <AdvancedMarker
            key={shop.id}
            position={{ lat: shop.lat, lng: shop.lng }}
            onClick={() => {
              closeAll()
              setSelectedShopId(shop.id)
            }}
          >
            {shop.genres?.emoji ? (
              <div
                className={`emoji-marker ${shop.status === 'visited' ? 'filled' : 'outline'}`}
                style={{ '--genre-color': shop.genres.color } as React.CSSProperties}
              >
                <span className="emoji-marker-glyph">{shop.genres.emoji}</span>
              </div>
            ) : (
              <Pin
                background={shop.genres?.color ?? DEFAULT_PIN_COLOR}
                borderColor="#fff"
                glyphColor="#fff"
                glyph={shop.status === 'visited' ? '★' : '☆'}
              />
            )}
          </AdvancedMarker>
        ))}

        {draft && <AdvancedMarker position={draft.position} />}

        {placePreview && (
          <>
            <AdvancedMarker position={placePreview.position} />
            <InfoWindow
              position={placePreview.position}
              pixelOffset={[0, -36]}
              onCloseClick={() => setPlacePreview(null)}
            >
              <div className="shop-info">
                {placePreview.photoUrl && (
                  <img
                    className="shop-info-photo"
                    src={placePreview.photoUrl}
                    alt=""
                  />
                )}
                <strong>{placePreview.name}</strong>
                <div>
                  {placePreview.rating != null && (
                    <span>
                      ★{placePreview.rating.toFixed(1)}
                      {placePreview.userRatingCount != null &&
                        `(${placePreview.userRatingCount})`}
                    </span>
                  )}
                  {placePreview.openNow != null && (
                    <span
                      className={
                        placePreview.openNow ? 'place-open' : 'place-closed'
                      }
                    >
                      {' '}
                      {placePreview.openNow ? '営業中' : '営業時間外'}
                    </span>
                  )}
                </div>
                {placePreview.address && (
                  <p className="shop-address">{placePreview.address}</p>
                )}
                <div className="shop-info-actions">
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setDraft(placePreview)
                      setPlacePreview(null)
                    }}
                  >
                    店を登録
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      window.open(
                        // Googleマップ公式のSearch Action URL形式。query_place_idで該当の場所を直接指定する
                        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(placePreview.name ?? '')}&query_place_id=${placePreview.googlePlaceId}`,
                        '_blank',
                        'noopener',
                      )
                    }
                  >
                    Googleマップで見る
                  </button>
                </div>
              </div>
            </InfoWindow>
          </>
        )}

        {selectedShop && !editingShop && (
          <InfoWindow
            position={{ lat: selectedShop.lat, lng: selectedShop.lng }}
            pixelOffset={[0, -36]}
            onCloseClick={() => setSelectedShopId(null)}
          >
            <div className="shop-info">
              {infoPhotoUrl && (
                <img className="shop-info-photo" src={infoPhotoUrl} alt="" />
              )}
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
                {selectedShop.google_place_id && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      window.open(
                        // Googleマップ公式のSearch Action URL形式。query_place_idで該当の場所を直接指定する
                        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(selectedShop.name)}&query_place_id=${selectedShop.google_place_id}`,
                        '_blank',
                        'noopener',
                      )
                    }
                  >
                    Googleマップで見る
                  </button>
                )}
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
        onKeywordResults={(results, query) => {
          closeAll()
          setView('map')
          setSearchResults(results)
          setSearchQuery(query)
        }}
        activeQuery={searchQuery}
      />

      <button
        type="button"
        className="menu-button"
        aria-label="メニュー"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        ⋮
      </button>
      {menuOpen && (
        <>
          <div className="menu-backdrop" onClick={() => setMenuOpen(false)} />
          <div className="app-menu">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false)
                closeAll()
                setImportOpen(true)
              }}
            >
              Googleマップのリストを取り込む
            </button>
            <button
              type="button"
              onClick={() => void supabase.auth.signOut()}
            >
              ログアウト
            </button>
          </div>
        </>
      )}

      <FilterBar
        genres={genres}
        statusFilter={statusFilter}
        genreFilter={genreFilter}
        ratingFilter={ratingFilter}
        onChangeStatus={setStatusFilter}
        onChangeGenre={setGenreFilter}
        onChangeRating={setRatingFilter}
        onGenresChanged={() => void loadData()}
      />

      {view === 'map' && searchResults.length > 0 && (
        <div className="search-hits">
          <span>
            「{searchQuery}」{searchResults.length}件
          </span>
          <button
            type="button"
            aria-label="検索結果を消す"
            onClick={() => {
              setSearchResults([])
              setSearchQuery('')
            }}
          >
            ×
          </button>
        </div>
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
          onGenresChanged={() => void loadData()}
          onClose={() => setImportOpen(false)}
          onImported={() => void loadData()}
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
          onGenresChanged={() => void loadData()}
          onSaved={() => {
            closeAll()
            void loadData()
          }}
          onCancel={closeAll}
        />
      )}

      {view === 'map' && (
        <>
          <div className="zoom-controls">
            <button type="button" aria-label="拡大" onClick={() => zoomBy(1)}>
              ＋
            </button>
            <button type="button" aria-label="縮小" onClick={() => zoomBy(-1)}>
              −
            </button>
          </div>
          <button
            type="button"
            className="locate-button"
            aria-label="現在地へ移動"
            onClick={handleLocate}
          >
            ◎
          </button>
        </>
      )}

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
