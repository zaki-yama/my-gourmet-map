import { useState } from 'react'
import { STATUS_LABELS, type Genre, type ShopStatus } from '../types'
import { GenrePicker, type GenrePickerValue } from './GenrePicker'

export type StatusFilter = 'all' | ShopStatus
export type GenreFilter = 'all' | 'none' | string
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
  /** ジャンルの追加・編集・削除後、一覧の再取得を依頼する */
  onGenresChanged: () => void
}

export function FilterBar({
  genres,
  statusFilter,
  genreFilter,
  ratingFilter,
  onChangeStatus,
  onChangeGenre,
  onChangeRating,
  onGenresChanged,
}: Props) {
  const [openSheet, setOpenSheet] = useState<'genre' | 'rating' | null>(null)
  const selectedGenre = genres.find((g) => g.id === genreFilter)

  const genrePickerValue: GenrePickerValue =
    genreFilter === 'none' ? null : genreFilter

  const handleGenrePickerChange = (v: GenrePickerValue) => {
    onChangeGenre(v === null ? 'none' : v)
    setOpenSheet(null)
  }

  // 「すべて」チップは廃止: 何も選択していない状態 = 全件表示
  return (
    <>
      <div className="filter-bar">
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
          className={`chip ${genreFilter !== 'all' ? 'active' : ''}`}
          onClick={() => setOpenSheet('genre')}
        >
          {genreFilter === 'none' ? (
            'ジャンルなし'
          ) : selectedGenre ? (
            <>
              {selectedGenre.emoji ?? (
                <span
                  className="chip-dot"
                  style={{ background: selectedGenre.color }}
                />
              )}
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

      {openSheet === 'genre' && (
        <GenrePicker
          title="ジャンルで絞り込み"
          genres={genres}
          value={genrePickerValue}
          showAllOption
          onChange={handleGenrePickerChange}
          onGenresChanged={onGenresChanged}
          onClose={() => setOpenSheet(null)}
        />
      )}

      {openSheet === 'rating' && (
        <>
          <div className="sheet-backdrop" onClick={() => setOpenSheet(null)} />
          <div className="genre-sheet">
            <div className="shop-detail-section-header">
              <h3>評価で絞り込み</h3>
              <button
                type="button"
                className="text-button"
                onClick={() => setOpenSheet(null)}
              >
                閉じる
              </button>
            </div>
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
          </div>
        </>
      )}
    </>
  )
}
