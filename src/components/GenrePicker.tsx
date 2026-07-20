import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { DEFAULT_PIN_COLOR, GENRE_COLORS, type Genre } from '../types'

/** 選択値。'all'=すべてのジャンル、null=ジャンルなし、string=ジャンルID */
export type GenrePickerValue = 'all' | null | string

type Props = {
  genres: Genre[]
  value: GenrePickerValue
  /** 「すべてのジャンル」を選択肢に含めるか(絞り込み用途のみ) */
  showAllOption?: boolean
  title: string
  onChange: (value: GenrePickerValue) => void
  /** ジャンルの追加・編集・削除後、一覧の再取得を依頼する */
  onGenresChanged: () => void
  onClose: () => void
}

type EditingGenre = {
  id: string | null // nullなら新規作成
  name: string
  emoji: string
  color: string
  parentId: string | null
}

function genreGlyph(g: Genre) {
  return g.emoji ?? <span className="chip-dot" style={{ background: g.color }} />
}

export function GenrePicker({
  genres,
  value,
  showAllOption = false,
  title,
  onChange,
  onGenresChanged,
  onClose,
}: Props) {
  const [editing, setEditing] = useState<EditingGenre | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const topLevel = genres.filter((g) => g.parent_id === null)
  const childrenOf = (parentId: string) =>
    genres.filter((g) => g.parent_id === parentId)

  const startEdit = (g: Genre) => {
    setError(null)
    setEditing({
      id: g.id,
      name: g.name,
      emoji: g.emoji ?? '',
      color: g.color,
      parentId: g.parent_id,
    })
  }

  const startCreate = (parentId: string | null) => {
    setError(null)
    setEditing({
      id: null,
      name: '',
      emoji: '',
      color: GENRE_COLORS[genres.length % GENRE_COLORS.length],
      parentId,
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
        parent_id: editing.parentId,
      }
      if (editing.id) {
        const { error } = await supabase
          .from('genres')
          .update(values)
          .eq('id', editing.id)
        if (error) throw error
        setEditing(null)
        onGenresChanged()
      } else {
        const { data, error } = await supabase
          .from('genres')
          .insert({ ...values, sort_order: genres.length })
          .select()
          .single()
        if (error) throw error
        setEditing(null)
        onGenresChanged()
        onChange(data.id)
      }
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
    if (value === g.id) onChange(null)
    onGenresChanged()
  }

  const rowContent = (g: Genre, isGroup: boolean) => (
    <>
      {isGroup ? (
        <span className="genre-row-label">
          {genreGlyph(g)}
          {g.name}
        </span>
      ) : (
        <button
          type="button"
          className={value === g.id ? 'active' : ''}
          onClick={() => onChange(g.id)}
        >
          {genreGlyph(g)}
          {g.name}
          {value === g.id && <span aria-hidden>✓</span>}
        </button>
      )}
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
    </>
  )

  const renderRow = (g: Genre) => (
    <li key={g.id} className="genre-row">
      {rowContent(g, false)}
    </li>
  )

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="genre-sheet">
        <div className="shop-detail-section-header">
          <h3>{title}</h3>
          <button type="button" className="text-button" onClick={onClose}>
            閉じる
          </button>
        </div>
        <ul className="genre-sheet-list">
          {showAllOption && (
            <li>
              <button
                type="button"
                className={value === 'all' ? 'active' : ''}
                onClick={() => onChange('all')}
              >
                すべてのジャンル
                {value === 'all' && <span aria-hidden>✓</span>}
              </button>
            </li>
          )}
          <li>
            <button
              type="button"
              className={value === null ? 'active' : ''}
              onClick={() => onChange(null)}
            >
              <span className="chip-dot" style={{ background: DEFAULT_PIN_COLOR }} />
              ジャンルなし
              {value === null && <span aria-hidden>✓</span>}
            </button>
          </li>
          {topLevel.map((g) => {
            const children = childrenOf(g.id)
            if (editing?.id === g.id) {
              return (
                <li key={g.id} className="genre-edit-row">
                  <GenreEditForm
                    editing={editing}
                    setEditing={setEditing}
                    genres={genres}
                    hasChildren={children.length > 0}
                    saving={saving}
                    onSave={() => void handleSave()}
                    onCancel={cancelEdit}
                  />
                </li>
              )
            }
            if (children.length === 0) return renderRow(g)
            return (
              <li key={g.id} className="genre-group">
                <div className="genre-row">{rowContent(g, true)}</div>
                <ul className="genre-sheet-list genre-sheet-sublist">
                  {children.map((c) =>
                    editing?.id === c.id ? (
                      <li key={c.id} className="genre-edit-row">
                        <GenreEditForm
                          editing={editing}
                          setEditing={setEditing}
                          genres={genres}
                          hasChildren={false}
                          saving={saving}
                          onSave={() => void handleSave()}
                          onCancel={cancelEdit}
                        />
                      </li>
                    ) : (
                      renderRow(c)
                    ),
                  )}
                </ul>
              </li>
            )
          })}
          {editing?.id === null && (
            <li className="genre-edit-row">
              <GenreEditForm
                editing={editing}
                setEditing={setEditing}
                genres={genres}
                hasChildren={false}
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
            onClick={() => startCreate(null)}
          >
            + 新しいジャンル
          </button>
        )}
      </div>
    </>
  )
}

function GenreEditForm({
  editing,
  setEditing,
  genres,
  hasChildren,
  saving,
  onSave,
  onCancel,
}: {
  editing: EditingGenre
  setEditing: (g: EditingGenre) => void
  genres: Genre[]
  hasChildren: boolean
  saving: boolean
  onSave: () => void
  onCancel: () => void
}) {
  const parentOptions = genres.filter(
    (g) => g.parent_id === null && g.id !== editing.id,
  )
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
      {!hasChildren && (
        <select
          value={editing.parentId ?? ''}
          onChange={(e) =>
            setEditing({ ...editing, parentId: e.target.value || null })
          }
        >
          <option value="">親ジャンルなし(トップレベル)</option>
          {parentOptions.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      )}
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
