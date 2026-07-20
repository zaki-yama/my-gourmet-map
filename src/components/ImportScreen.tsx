import { useMap, useMapsLibrary } from '@vis.gl/react-google-maps'
import { useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  DEFAULT_PIN_COLOR,
  STATUS_LABELS,
  type Genre,
  type LatLng,
  type ShopStatus,
} from '../types'
import { GenrePicker, type GenrePickerValue } from './GenrePicker'

type Props = {
  genres: Genre[]
  /** 登録済み判定用。shopsのgoogle_place_id一覧 */
  existingPlaceIds: Set<string>
  /** ジャンルの追加・編集・削除後、一覧の再取得を依頼する */
  onGenresChanged: () => void
  onClose: () => void
  /** 1件以上登録できたときに呼ぶ(shopsの再取得) */
  onImported: () => void
}

type MatchState = 'ok' | 'not_found' | 'registered' | 'duplicate'

type ImportRow = {
  title: string
  note: string | null
  match: {
    placeId: string
    name: string
    address: string | null
    position: LatLng
  } | null
  state: MatchState
  checked: boolean
}

type Phase =
  | { step: 'input' }
  | { step: 'matching'; done: number; total: number }
  | { step: 'confirm' }
  | { step: 'importing' }
  | { step: 'done'; imported: number; skipped: number }

const STATE_BADGES: Record<Exclude<MatchState, 'ok'>, string> = {
  not_found: '見つかりませんでした',
  registered: '登録済み',
  duplicate: 'リスト内で重複',
}

/** ダブルクォート対応の簡易CSVパーサ */
function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += c
      }
    } else if (c === '"') {
      inQuotes = true
    } else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      field = ''
      rows.push(row)
      row = []
    } else {
      field += c
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ''))
}

/** Takeoutの保存リストCSVから (店名, メモ) の一覧を取り出す */
function extractEntries(text: string): { title: string; note: string | null }[] {
  const rows = parseCsv(text)
  if (rows.length === 0) return []

  const header = rows[0].map((h) => h.trim().toLowerCase())
  const titleIdx = header.findIndex((h) => h === 'title' || h === 'タイトル')
  const noteIdx = header.findIndex((h) => h === 'note' || h === 'メモ')
  const dataRows = titleIdx >= 0 ? rows.slice(1) : rows

  return dataRows
    .map((r) => ({
      title: (r[titleIdx >= 0 ? titleIdx : 0] ?? '').trim(),
      note: (r[noteIdx >= 0 ? noteIdx : 1] ?? '').trim() || null,
    }))
    .filter((e) => e.title !== '')
}

export function ImportScreen({
  genres,
  existingPlaceIds,
  onGenresChanged,
  onClose,
  onImported,
}: Props) {
  const map = useMap()
  const places = useMapsLibrary('places')
  const [phase, setPhase] = useState<Phase>({ step: 'input' })
  const [rows, setRows] = useState<ImportRow[]>([])
  const [status, setStatus] = useState<ShopStatus>('want_to_go')
  const [genreId, setGenreId] = useState<string | null>(null)
  const [genrePickerOpen, setGenrePickerOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const selectedGenre = genres.find((g) => g.id === genreId)

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !places) return

    setError(null)
    const entries = extractEntries(await file.text())
    if (entries.length === 0) {
      setError('CSVから店名を読み取れませんでした。ファイルを確認してください。')
      return
    }

    setPhase({ step: 'matching', done: 0, total: entries.length })
    const seenPlaceIds = new Set<string>()
    const results: ImportRow[] = []

    for (const [i, entry] of entries.entries()) {
      let match: ImportRow['match'] = null
      try {
        const { places: found } = await places.Place.searchByText({
          textQuery: entry.title,
          fields: ['displayName', 'formattedAddress', 'location', 'id'],
          locationBias: map?.getCenter() ?? undefined,
          language: 'ja',
          region: 'jp',
          maxResultCount: 1,
        })
        const p = found[0]
        if (p?.location) {
          match = {
            placeId: p.id,
            name: p.displayName ?? entry.title,
            address: p.formattedAddress ?? null,
            position: { lat: p.location.lat(), lng: p.location.lng() },
          }
        }
      } catch {
        // 照合失敗はnot_found扱いにして続行
      }

      let state: MatchState = 'ok'
      if (!match) state = 'not_found'
      else if (existingPlaceIds.has(match.placeId)) state = 'registered'
      else if (seenPlaceIds.has(match.placeId)) state = 'duplicate'
      if (match) seenPlaceIds.add(match.placeId)

      results.push({ ...entry, match, state, checked: state === 'ok' })
      setPhase({ step: 'matching', done: i + 1, total: entries.length })
    }

    setRows(results)
    setPhase({ step: 'confirm' })
  }

  const toggleRow = (index: number) => {
    setRows((prev) =>
      prev.map((r, i) => (i === index ? { ...r, checked: !r.checked } : r)),
    )
  }

  const selectedCount = rows.filter((r) => r.checked).length

  const handleImport = async () => {
    setPhase({ step: 'importing' })
    setError(null)
    let imported = 0
    let skipped = 0

    // 一括insertは1件の重複で全滅するため、件数を数えながら1件ずつ入れる
    for (const row of rows) {
      if (!row.checked || !row.match) continue
      const { error } = await supabase.from('shops').insert({
        name: row.match.name,
        address: row.match.address,
        lat: row.match.position.lat,
        lng: row.match.position.lng,
        google_place_id: row.match.placeId,
        status,
        genre_id: genreId,
        memo: row.note,
      })
      if (!error) {
        imported++
      } else if (error.code === '23505') {
        skipped++
      } else {
        setError(`登録に失敗しました: ${error.message}`)
        break
      }
    }

    if (imported > 0) onImported()
    setPhase({ step: 'done', imported, skipped })
  }

  return (
    <div className="import-screen">
      <div className="import-header">
        <button
          type="button"
          className="search-back-button"
          aria-label="閉じる"
          onClick={onClose}
        >
          ←
        </button>
        <strong>Googleマップのリストを取り込む</strong>
      </div>

      <div className="import-body">
        {phase.step === 'input' && (
          <>
            <p className="import-lead">
              Googleマップの保存リストは、Google
              Takeoutでエクスポートして取り込めます。
            </p>
            <ol className="import-steps">
              <li>
                <a
                  href="https://takeout.google.com/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Google Takeout
                </a>
                を開き、「保存済み」だけを選んでエクスポートする
              </li>
              <li>届いたZIPを開くと、リストごとのCSVファイルが入っている</li>
              <li>取り込みたいリストのCSVをここで選ぶ</li>
            </ol>
            <label className="primary-button import-file-label">
              CSVファイルを選ぶ
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => void handleFile(e)}
                disabled={!places}
                hidden
              />
            </label>
            <p className="import-hint">
              店名をもとにGoogleマップと照合するため、次の画面で内容を確認してから登録します。
            </p>
          </>
        )}

        {phase.step === 'matching' && (
          <p className="import-progress">
            Googleマップと照合中… {phase.done} / {phase.total}
          </p>
        )}

        {phase.step === 'confirm' && (
          <>
            <div className="import-controls">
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
            </div>

            <ul className="import-rows">
              {rows.map((row, i) => (
                <li key={i} className="import-row">
                  <input
                    type="checkbox"
                    checked={row.checked}
                    disabled={row.state === 'not_found'}
                    onChange={() => toggleRow(i)}
                  />
                  <div className="import-row-texts">
                    <span>{row.match?.name ?? row.title}</span>
                    {row.match?.name && row.match.name !== row.title && (
                      <span className="import-row-sub">リスト名: {row.title}</span>
                    )}
                    {row.match?.address && (
                      <span className="import-row-sub">{row.match.address}</span>
                    )}
                    {row.state !== 'ok' && (
                      <span className="import-row-badge">
                        {STATE_BADGES[row.state]}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}

        {phase.step === 'importing' && (
          <p className="import-progress">登録中…</p>
        )}

        {phase.step === 'done' && (
          <p className="import-progress">
            {phase.imported}件登録しました
            {phase.skipped > 0 && `(登録済みのため${phase.skipped}件スキップ)`}
          </p>
        )}

        {error && <p className="form-error">{error}</p>}
      </div>

      {phase.step === 'confirm' && (
        <div className="import-footer">
          <button
            type="button"
            className="primary-button"
            disabled={selectedCount === 0}
            onClick={() => void handleImport()}
          >
            {selectedCount}件を登録
          </button>
        </div>
      )}

      {phase.step === 'done' && (
        <div className="import-footer">
          <button type="button" className="primary-button" onClick={onClose}>
            閉じる
          </button>
        </div>
      )}
    </div>
  )
}
