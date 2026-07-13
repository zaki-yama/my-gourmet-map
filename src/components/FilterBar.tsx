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
  return (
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
      {genres.map((g) => (
        <button
          key={g.id}
          type="button"
          className={`chip ${genreFilter === g.id ? 'active' : ''}`}
          onClick={() => onChangeGenre(genreFilter === g.id ? 'all' : g.id)}
        >
          <span className="chip-dot" style={{ background: g.color }} />
          {g.name}
        </button>
      ))}
    </div>
  )
}
