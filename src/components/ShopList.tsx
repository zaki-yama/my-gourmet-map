import { STATUS_LABELS, type ShopStatus, type ShopWithGenre } from '../types'

type Props = {
  shops: ShopWithGenre[]
  onSelect: (shop: ShopWithGenre) => void
}

export function ShopList({ shops, onSelect }: Props) {
  if (shops.length === 0) {
    return (
      <div className="shop-list">
        <p className="shop-list-empty">該当する店がありません</p>
      </div>
    )
  }

  return (
    <div className="shop-list">
      <ul>
        {shops.map((shop) => (
          <li key={shop.id}>
            <button type="button" onClick={() => onSelect(shop)}>
              <div className="shop-list-title">
                <strong>{shop.name}</strong>
                {shop.rating && (
                  <span className="shop-list-rating">
                    {'★'.repeat(shop.rating)}
                  </span>
                )}
              </div>
              <div className="shop-list-meta">
                {shop.genres && (
                  <span
                    className="genre-chip"
                    style={{ background: shop.genres.color }}
                  >
                    {shop.genres.name}
                  </span>
                )}
                <span>{STATUS_LABELS[shop.status as ShopStatus]}</span>
              </div>
              {shop.address && (
                <div className="shop-list-address">{shop.address}</div>
              )}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
