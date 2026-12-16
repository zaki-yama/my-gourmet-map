import { InfoWindow } from '@vis.gl/react-google-maps'
import { openInGoogleMaps } from '../../lib/googleMaps'
import { STATUS_LABELS, type ShopStatus, type ShopWithGenre } from '../../types'

type Props = {
  shop: ShopWithGenre
  /** 吹き出しのヘッダー画像(店の最新写真) */
  photoUrl: string | null
  onClose: () => void
  onOpenDetail: () => void
  onEdit: () => void
  onDelete: () => void
}

/** 登録済みの店のピンをタップしたときの吹き出し */
export function ShopInfoWindow({
  shop,
  photoUrl,
  onClose,
  onOpenDetail,
  onEdit,
  onDelete,
}: Props) {
  const placeId = shop.google_place_id

  return (
    <InfoWindow
      position={{ lat: shop.lat, lng: shop.lng }}
      pixelOffset={[0, -36]}
      onCloseClick={onClose}
    >
      <div className="shop-info">
        {photoUrl && <img className="shop-info-photo" src={photoUrl} alt="" />}
        <strong>{shop.name}</strong>
        <div>
          {shop.genres && (
            <span className="genre-chip" style={{ background: shop.genres.color }}>
              {shop.genres.name}
            </span>
          )}
          <span>{STATUS_LABELS[shop.status as ShopStatus]}</span>
          {shop.rating && <span> {'★'.repeat(shop.rating)}</span>}
        </div>
        {shop.address && <p className="shop-address">{shop.address}</p>}
        {shop.memo && <p>{shop.memo}</p>}
        <div className="shop-info-actions">
          <button type="button" className="text-button" onClick={onOpenDetail}>
            記録・写真
          </button>
          <button type="button" className="text-button" onClick={onEdit}>
            編集
          </button>
          <button type="button" className="text-button danger" onClick={onDelete}>
            削除
          </button>
          {placeId && (
            <button
              type="button"
              className="text-button"
              onClick={() => openInGoogleMaps(shop.name, placeId)}
            >
              Googleマップで見る
            </button>
          )}
        </div>
      </div>
    </InfoWindow>
  )
}
