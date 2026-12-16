import { AdvancedMarker, Pin } from '@vis.gl/react-google-maps'
import { DEFAULT_PIN_COLOR, type ShopWithGenre } from '../../types'

type Props = {
  shop: ShopWithGenre
  onClick: () => void
}

/** 登録済みの店のピン。ジャンルに絵文字があれば絵文字マーカー、なければ色付きピン */
export function ShopMarker({ shop, onClick }: Props) {
  return (
    <AdvancedMarker position={{ lat: shop.lat, lng: shop.lng }} onClick={onClick}>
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
  )
}
