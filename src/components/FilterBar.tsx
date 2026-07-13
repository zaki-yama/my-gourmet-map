import { useState } from 'react'
import { STATUS_LABELS, type Genre, type ShopStatus } from '../types'

export type StatusFilter = 'all' | ShopStatus
export type GenreFilter = 'all' | string

type Props = {
  genres: Genre[]
  statusFilter: StatusFilter
  genreFilter: GenreFilter
  onChangeStatus: (f: StatusFilter) => void
  onChangeGenre: (f: GenreFilter) => void
}

export function FilterBar({
  genres,
  statusFilter,
  genreFilter,
  onChangeStatus,
  onChangeGenre,
}: Props) {
  const [genreOpen, setGenreOpen] = useState(false)
  const selectedGenre = genres.find((g) => g.id === genreFilter)

  return (
    <>
      <div className="filter-bar">
        <button
          type="button"
          className={`chip ${statusFilter === 'all' && genreFilter === 'all' ? 'active' : ''}`}
          onClick={() => {
            onChangeStatus('all')
            onChangeGenre('all')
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
          onClick={() => setGenreOpen(true)}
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
      </div>

      {genreOpen && (
        <>
          <div
            className="sheet-backdrop"
            onClick={() => setGenreOpen(false)}
          />
          <div className="genre-sheet">
            <div className="shop-detail-section-header">
              <h3>ジャンルで絞り込み</h3>
              <button
                type="button"
                className="text-button"
                onClick={() => setGenreOpen(false)}
              >
                閉じる
              </button>
            </div>
            <ul className="genre-sheet-list">
              <li>
                <button
                  type="button"
                  className={genreFilter === 'all' ? 'active' : ''}
                  onClick={() => {
                    onChangeGenre('all')
                    setGenreOpen(false)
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
                      setGenreOpen(false)
                    }}
                  >
                    <span className="chip-dot" style={{ background: g.color }} />
                    {g.name}
                    {genreFilter === g.id && <span aria-hidden>✓</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </>
  )
}
