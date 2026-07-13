import { useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  GENRE_COLORS,
  STATUS_LABELS,
  type Genre,
  type LatLng,
  type ShopStatus,
  type ShopWithGenre,
} from '../types'

const NEW_GENRE = '__new__'

type Props = {
  /** 新規登録時のピン位置。editShop指定時は不要 */
  position?: LatLng
  /** 指定すると編集モードになる */
  editShop?: ShopWithGenre
  genres: Genre[]
  onSaved: () => void
  onCancel: () => void
}

export function ShopForm({ position, editShop, genres, onSaved, onCancel }: Props) {
  const [name, setName] = useState(editShop?.name ?? '')
  const [genreChoice, setGenreChoice] = useState(editShop?.genre_id ?? '')
  const [newGenreName, setNewGenreName] = useState('')
  const [status, setStatus] = useState<ShopStatus>(
    (editShop?.status as ShopStatus) ?? 'want_to_go',
  )
  const [rating, setRating] = useState<number | null>(editShop?.rating ?? null)
  const [memo, setMemo] = useState(editShop?.memo ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)

    try {
      let genreId: string | null = genreChoice || null

      if (genreChoice === NEW_GENRE) {
        const { data, error } = await supabase
          .from('genres')
          .insert({
            name: newGenreName.trim(),
            color: GENRE_COLORS[genres.length % GENRE_COLORS.length],
            sort_order: genres.length,
          })
          .select()
          .single()
        if (error) throw error
        genreId = data.id
      }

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
        if (!position) throw new Error('位置が指定されていません')
        const { error } = await supabase
          .from('shops')
          .insert({ ...values, lat: position.lat, lng: position.lng })
        if (error) throw error
      }

      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存に失敗しました')
      setSaving(false)
    }
  }

  return (
    <form className="shop-form" onSubmit={handleSubmit}>
      <div className="shop-form-header">
        <strong>{editShop ? '店を編集' : '店を登録'}</strong>
        <button type="button" className="text-button" onClick={onCancel}>
          キャンセル
        </button>
      </div>

      <input
        type="text"
        placeholder="店名(必須)"
        value={name}
        onChange={(e) => setName(e.target.value)}
        required
        autoFocus={!editShop}
      />

      <div className="form-row">
        <select
          value={genreChoice}
          onChange={(e) => setGenreChoice(e.target.value)}
        >
          <option value="">ジャンルなし</option>
          {genres.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
          <option value={NEW_GENRE}>+ 新しいジャンル</option>
        </select>
        {genreChoice === NEW_GENRE && (
          <input
            type="text"
            placeholder="ジャンル名"
            value={newGenreName}
            onChange={(e) => setNewGenreName(e.target.value)}
            required
          />
        )}
      </div>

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
        <span className="rating-hint">{rating ? `${rating} / 5` : '未評価'}</span>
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
  )
}
