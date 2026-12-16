import { AdvancedMarker, InfoWindow } from '@vis.gl/react-google-maps'
import { openInGoogleMaps } from '../../lib/googleMaps'
import type { PlacePreview } from '../../lib/places'

type Props = {
  preview: PlacePreview
  onClose: () => void
  onRegister: () => void
}

/** 地図上のPOIをタップしたときのプレビューカード(未登録の店) */
export function PlacePreviewWindow({ preview, onClose, onRegister }: Props) {
  return (
    <>
      <AdvancedMarker position={preview.position} />
      <InfoWindow
        position={preview.position}
        pixelOffset={[0, -36]}
        onCloseClick={onClose}
      >
        <div className="shop-info">
          {preview.photoUrl && (
            <img className="shop-info-photo" src={preview.photoUrl} alt="" />
          )}
          <strong>{preview.name}</strong>
          <div>
            {preview.rating != null && (
              <span>
                ★{preview.rating.toFixed(1)}
                {preview.userRatingCount != null &&
                  `(${preview.userRatingCount})`}
              </span>
            )}
            {preview.openNow != null && (
              <span className={preview.openNow ? 'place-open' : 'place-closed'}>
                {' '}
                {preview.openNow ? '営業中' : '営業時間外'}
              </span>
            )}
          </div>
          {preview.address && <p className="shop-address">{preview.address}</p>}
          <div className="shop-info-actions">
            <button type="button" className="text-button" onClick={onRegister}>
              店を登録
            </button>
            <button
              type="button"
              className="text-button"
              onClick={() =>
                openInGoogleMaps(preview.name ?? '', preview.googlePlaceId ?? '')
              }
            >
              Googleマップで見る
            </button>
          </div>
        </div>
      </InfoWindow>
    </>
  )
}
