import { useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  DEFAULT_PIN_COLOR,
  STATUS_LABELS,
  type DraftShop,
  type Genre,
  type ShopStatus,
  type ShopWithGenre,
} from '../types'
import { GenrePicker, type GenrePickerValue } from './GenrePicker'

type Props = {
  /** 新規登録時の下書き(位置+検索経由ならプリフィル)。editShop指定時は不要 */
  draft?: DraftShop
  /** 指定すると編集モードになる */
  editShop?: ShopWithGenre
  genres: Genre[]
  /** ジャンルの追加・編集・削除後、一覧の再取得を依頼する */
  onGenresChanged: () => void
  onSaved: () => void
  onCancel: () => void
}

export function ShopForm({
  draft,
  editShop,
  genres,
  onGenresChanged,
  onSaved,
  onCancel,
}: Props) {
  const [name, setName] = useState(editShop?.name ?? draft?.name ?? '')
  const [genreId, setGenreId] = useState<string | null>(
    editShop?.genre_id ?? null,
  )
  const [genrePickerOpen, setGenrePickerOpen] = useState(false)
  const [status, setStatus] = useState<ShopStatus>(
    (editShop?.status as ShopStatus) ?? 'want_to_go',
  )
  const [rating, setRating] = useState<number | null>(editShop?.rating ?? null)
  const [memo, setMemo] = useState(editShop?.memo ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedGenre = genres.find((g) => g.id === genreId)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)

    try {
      const values = {
        name: name.trim(),
        genre_id: genreId,
        status,
        rating,
        memo: memo.trim() || null,
      }

      if (editShop) {
        const { error } = await supabase
          .from('shops')
          .update(values)
          .eq('id', editShop.id)
        if (error) throw error
      } else {
        if (!draft) throw new Error('位置が指定されていません')
        const { error } = await supabase.from('shops').insert({
          ...values,
          lat: draft.position.lat,
          lng: draft.position.lng,
          address: draft.address ?? null,
          google_place_id: draft.googlePlaceId ?? null,
        })
        if (error) {
          // (user_id, google_place_id) のユニーク制約違反 = 登録済みの店
          if (error.code === '23505') {
            throw new Error('この店はすでに登録されています')
          }
          throw error
        }
      }

      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存に失敗しました')
      setSaving(false)
    }
  }

  return (
    <>
      <form className="shop-form" onSubmit={handleSubmit}>
        <div className="shop-form-header">
          <strong>{editShop ? '店を編集' : '店を登録'}</strong>
          <button type="button" className="text-button" onClick={onCancel}>
            キャンセル
          </button>
        </div>

        {(draft?.address ?? editShop?.address) && (
          <p className="shop-form-address">
            📍 {draft?.address ?? editShop?.address}
          </p>
        )}

        <input
          type="text"
          placeholder="店名(必須)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          autoFocus={!editShop && !draft?.name}
        />

        <button
          type="button"
          className="genre-select-trigger"
          onClick={() => setGenrePickerOpen(true)}
        >
          {selectedGenre ? (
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
            <>
              <span
                className="chip-dot"
                style={{ background: DEFAULT_PIN_COLOR }}
              />
              ジャンルなし
            </>
          )}
          <span className="chip-caret">▾</span>
        </button>

        <div className="status-toggle">
          {(Object.keys(STATUS_LABELS) as ShopStatus[]).map((s) => (
            <button
              key={s}
              type="button"
              className={status === s ? 'active' : ''}
              onClick={() => setStatus(s)}
            >
              {s === 'want_to_go' ? '☆' : '★'} {STATUS_LABELS[s]}
            </button>
          ))}
        </div>

        <div className="rating-input">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className={rating !== null && n <= rating ? 'filled' : ''}
              onClick={() => setRating(rating === n ? null : n)}
              aria-label={`星${n}`}
            >
              ★
            </button>
          ))}
          <span className="rating-hint">
            {rating ? `${rating} / 5` : '未評価'}
          </span>
        </div>

        <textarea
          placeholder="メモ"
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          rows={2}
        />

        {error && <p className="form-error">{error}</p>}

        <button type="submit" className="primary-button" disabled={saving}>
          {saving ? '保存中…' : '保存'}
        </button>
      </form>

      {genrePickerOpen && (
        <GenrePicker
          title="ジャンルを選択"
          genres={genres}
          value={genreId}
          onChange={(v: GenrePickerValue) => {
            setGenreId(v === 'all' ? null : v)
            setGenrePickerOpen(false)
          }}
          onGenresChanged={onGenresChanged}
          onClose={() => setGenrePickerOpen(false)}
        />
      )}
    </>
  )
}
