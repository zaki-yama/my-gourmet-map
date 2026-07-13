import { useState } from 'react'
import { STATUS_LABELS, type Genre, type ShopStatus } from '../types'

export type StatusFilter = 'all' | ShopStatus
export type GenreFilter = 'all' | string
export type RatingFilter = 'all' | 1 | 2 | 3 | 4 | 5

const RATING_OPTIONS: (1 | 2 | 3 | 4 | 5)[] = [5, 4, 3, 2, 1]

const ratingLabel = (r: 1 | 2 | 3 | 4 | 5) =>
  r === 5 ? '★5' : `★${r}以上`

type Props = {
  genres: Genre[]
  statusFilter: StatusFilter
  genreFilter: GenreFilter
  ratingFilter: RatingFilter
  onChangeStatus: (f: StatusFilter) => void
  onChangeGenre: (f: GenreFilter) => void
  onChangeRating: (f: RatingFilter) => void
}

export function FilterBar({
  genres,
  statusFilter,
  genreFilter,
  ratingFilter,
  onChangeStatus,
  onChangeGenre,
  onChangeRating,
}: Props) {
  const [openSheet, setOpenSheet] = useState<'genre' | 'rating' | null>(null)
  const selectedGenre = genres.find((g) => g.id === genreFilter)
  const allActive =
    statusFilter === 'all' && genreFilter === 'all' && ratingFilter === 'all'

  return (
    <>
      <div className="filter-bar">
        <button
          type="button"
          className={`chip ${allActive ? 'active' : ''}`}
          onClick={() => {
            onChangeStatus('all')
            onChangeGenre('all')
            onChangeRating('all')
          }}
        >
          すべて
        </button>
        {(Object.keys(STATUS_LABELS) as ShopStatus[]).map((s) => (
          <button
            key={s}
            type="button"
            className={`chip ${statusFilter === s ? 'active' : ''}`}
            onClick={() => onChangeStatus(statusFilter === s ? 'all' : s)}
          >
            {s === 'want_to_go' ? '☆' : '★'} {STATUS_LABELS[s]}
          </button>
        ))}
        <button
          type="button"
          className={`chip ${selectedGenre ? 'active' : ''}`}
          onClick={() => setOpenSheet('genre')}
        >
          {selectedGenre ? (
            <>
              <span
                className="chip-dot"
                style={{ background: selectedGenre.color }}
              />
              {selectedGenre.name}
            </>
          ) : (
            'ジャンル'
          )}
          <span className="chip-caret">▾</span>
        </button>
        <button
          type="button"
          className={`chip ${ratingFilter !== 'all' ? 'active' : ''}`}
          onClick={() => setOpenSheet('rating')}
        >
          {ratingFilter === 'all' ? '評価' : ratingLabel(ratingFilter)}
          <span className="chip-caret">▾</span>
        </button>
      </div>

      {openSheet && (
        <>
          <div className="sheet-backdrop" onClick={() => setOpenSheet(null)} />
          <div className="genre-sheet">
            <div className="shop-detail-section-header">
              <h3>
                {openSheet === 'genre' ? 'ジャンルで絞り込み' : '評価で絞り込み'}
              </h3>
              <button
                type="button"
                className="text-button"
                onClick={() => setOpenSheet(null)}
              >
                閉じる
              </button>
            </div>
            {openSheet === 'genre' ? (
              <ul className="genre-sheet-list">
                <li>
                  <button
                    type="button"
                    className={genreFilter === 'all' ? 'active' : ''}
                    onClick={() => {
                      onChangeGenre('all')
                      setOpenSheet(null)
                    }}
                  >
                    すべてのジャンル
                    {genreFilter === 'all' && <span aria-hidden>✓</span>}
                  </button>
                </li>
                {genres.map((g) => (
                  <li key={g.id}>
                    <button
                      type="button"
                      className={genreFilter === g.id ? 'active' : ''}
                      onClick={() => {
                        onChangeGenre(g.id)
                        setOpenSheet(null)
                      }}
                    >
                      <span
                        className="chip-dot"
                        style={{ background: g.color }}
                      />
                      {g.name}
                      {genreFilter === g.id && <span aria-hidden>✓</span>}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="genre-sheet-list">
                <li>
                  <button
                    type="button"
                    className={ratingFilter === 'all' ? 'active' : ''}
                    onClick={() => {
                      onChangeRating('all')
                      setOpenSheet(null)
                    }}
                  >
                    すべての評価
                    {ratingFilter === 'all' && <span aria-hidden>✓</span>}
                  </button>
                </li>
                {RATING_OPTIONS.map((r) => (
                  <li key={r}>
                    <button
                      type="button"
                      className={ratingFilter === r ? 'active' : ''}
                      onClick={() => {
                        onChangeRating(r)
                        setOpenSheet(null)
                      }}
                    >
                      <span className="rating-stars">
                        {'★'.repeat(r)}
                        {'☆'.repeat(5 - r)}
                      </span>
                      {r < 5 && '以上'}
                      {ratingFilter === r && <span aria-hidden>✓</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </>
  )
}
