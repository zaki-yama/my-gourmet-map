import { useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  DEFAULT_PIN_COLOR,
  GENRE_COLORS,
  STATUS_LABELS,
  type Genre,
  type ShopStatus,
} from '../types'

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

type EditingGenre = {
  id: string | null // nullなら新規作成
  name: string
  emoji: string
  color: string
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
  const [editing, setEditing] = useState<EditingGenre | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const selectedGenre = genres.find((g) => g.id === genreFilter)

  const startEdit = (g: Genre) => {
    setError(null)
    setEditing({ id: g.id, name: g.name, emoji: g.emoji ?? '', color: g.color })
  }

  const startCreate = () => {
    setError(null)
    setEditing({
      id: null,
      name: '',
      emoji: '',
      color: GENRE_COLORS[genres.length % GENRE_COLORS.length],
    })
  }

  const cancelEdit = () => setEditing(null)

  const handleSave = async () => {
    if (!editing) return
    const name = editing.name.trim()
    if (!name) return
    setSaving(true)
    setError(null)
    try {
      const values = {
        name,
        emoji: editing.emoji.trim() || null,
        color: editing.color,
      }
      const { error } = editing.id
        ? await supabase.from('genres').update(values).eq('id', editing.id)
        : await supabase
            .from('genres')
            .insert({ ...values, sort_order: genres.length })
      if (error) throw error
      setEditing(null)
      onGenresChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (g: Genre) => {
    if (
      !window.confirm(
        `「${g.name}」を削除しますか?このジャンルの店は「ジャンルなし」になります。`,
      )
    )
      return
    setError(null)
    const { error } = await supabase.from('genres').delete().eq('id', g.id)
    if (error) {
      setError(error.message)
      return
    }
    if (genreFilter === g.id) onChangeGenre('all')
    onGenresChanged()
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

      {openSheet && (
        <>
          <div
            className="sheet-backdrop"
            onClick={() => {
              setOpenSheet(null)
              setEditing(null)
            }}
          />
          <div className="genre-sheet">
            <div className="shop-detail-section-header">
              <h3>
                {openSheet === 'genre' ? 'ジャンルで絞り込み' : '評価で絞り込み'}
              </h3>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setOpenSheet(null)
                  setEditing(null)
                }}
              >
                閉じる
              </button>
            </div>
            {openSheet === 'genre' ? (
              <>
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
                  <li>
                    <button
                      type="button"
                      className={genreFilter === 'none' ? 'active' : ''}
                      onClick={() => {
                        onChangeGenre('none')
                        setOpenSheet(null)
                      }}
                    >
                      <span
                        className="chip-dot"
                        style={{ background: DEFAULT_PIN_COLOR }}
                      />
                      ジャンルなし
                      {genreFilter === 'none' && <span aria-hidden>✓</span>}
                    </button>
                  </li>
                  {genres.map((g) =>
                    editing?.id === g.id ? (
                      <li key={g.id} className="genre-edit-row">
                        <GenreEditForm
                          editing={editing}
                          setEditing={setEditing}
                          saving={saving}
                          onSave={() => void handleSave()}
                          onCancel={cancelEdit}
                        />
                      </li>
                    ) : (
                      <li key={g.id} className="genre-row">
                        <button
                          type="button"
                          className={genreFilter === g.id ? 'active' : ''}
                          onClick={() => {
                            onChangeGenre(g.id)
                            setOpenSheet(null)
                          }}
                        >
                          {g.emoji ?? (
                            <span
                              className="chip-dot"
                              style={{ background: g.color }}
                            />
                          )}
                          {g.name}
                          {genreFilter === g.id && <span aria-hidden>✓</span>}
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label="ジャンルを編集"
                          onClick={() => startEdit(g)}
                        >
                          ✎
                        </button>
                        <button
                          type="button"
                          className="icon-button danger"
                          aria-label="ジャンルを削除"
                          onClick={() => void handleDelete(g)}
                        >
                          ×
                        </button>
                      </li>
                    ),
                  )}
                  {editing?.id === null && (
                    <li className="genre-edit-row">
                      <GenreEditForm
                        editing={editing}
                        setEditing={setEditing}
                        saving={saving}
                        onSave={() => void handleSave()}
                        onCancel={cancelEdit}
                      />
                    </li>
                  )}
                </ul>
                {error && <p className="form-error">{error}</p>}
                {!editing && (
                  <button
                    type="button"
                    className="text-button genre-add-button"
                    onClick={startCreate}
                  >
                    + 新しいジャンル
                  </button>
                )}
              </>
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

function GenreEditForm({
  editing,
  setEditing,
  saving,
  onSave,
  onCancel,
}: {
  editing: EditingGenre
  setEditing: (g: EditingGenre) => void
  saving: boolean
  onSave: () => void
  onCancel: () => void
}) {
  return (
    <div className="genre-edit-form">
      <div className="form-row">
        <input
          type="text"
          placeholder="絵文字"
          value={editing.emoji}
          maxLength={4}
          className="genre-emoji-input"
          onChange={(e) => setEditing({ ...editing, emoji: e.target.value })}
        />
        <input
          type="text"
          placeholder="ジャンル名"
          value={editing.name}
          autoFocus
          onChange={(e) => setEditing({ ...editing, name: e.target.value })}
        />
      </div>
      <div className="genre-color-swatches">
        {GENRE_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            className={`color-swatch ${editing.color === c ? 'active' : ''}`}
            style={{ background: c }}
            aria-label={c}
            onClick={() => setEditing({ ...editing, color: c })}
          />
        ))}
      </div>
      <div className="genre-edit-actions">
        <button type="button" className="text-button" onClick={onCancel}>
          キャンセル
        </button>
        <button
          type="button"
          className="primary-button"
          disabled={saving || !editing.name.trim()}
          onClick={onSave}
        >
          保存
        </button>
      </div>
    </div>
  )
}
