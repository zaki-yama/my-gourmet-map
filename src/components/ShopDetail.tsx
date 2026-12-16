import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { prepareImageForUpload } from '../lib/compressImage'
import {
  STATUS_LABELS,
  type Photo,
  type ShopStatus,
  type ShopWithGenre,
  type Visit,
} from '../types'

type PhotoWithUrl = Photo & { url: string }

type Props = {
  shop: ShopWithGenre
  onClose: () => void
  /** 訪問記録によるステータス自動変更など、shopsの再取得が必要なときに呼ぶ */
  onChanged: () => void
}

function today() {
  return new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD
}

export function ShopDetail({ shop, onClose, onChanged }: Props) {
  const [visits, setVisits] = useState<Visit[]>([])
  const [photos, setPhotos] = useState<PhotoWithUrl[]>([])
  const [visitFormOpen, setVisitFormOpen] = useState(false)
  const [visitDate, setVisitDate] = useState(today())
  const [visitMemo, setVisitMemo] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadRecords = useCallback(async () => {
    const [visitsRes, photosRes] = await Promise.all([
      supabase
        .from('visits')
        .select('*')
        .eq('shop_id', shop.id)
        .order('visited_on', { ascending: false }),
      supabase
        .from('photos')
        .select('*')
        .eq('shop_id', shop.id)
        .order('created_at', { ascending: false }),
    ])
    setVisits(visitsRes.data ?? [])

    const photoRows = photosRes.data ?? []
    if (photoRows.length === 0) {
      setPhotos([])
      return
    }
    const { data: signed } = await supabase.storage
      .from('photos')
      .createSignedUrls(
        photoRows.map((p) => p.storage_path),
        3600,
      )
    setPhotos(
      photoRows.map((p, i) => ({ ...p, url: signed?.[i]?.signedUrl ?? '' })),
    )
  }, [shop.id])

  useEffect(() => {
    void loadRecords()
  }, [loadRecords])

  const handleAddVisit = async () => {
    setBusy(true)
    setError(null)
    try {
      const { error } = await supabase.from('visits').insert({
        shop_id: shop.id,
        visited_on: visitDate,
        memo: visitMemo.trim() || null,
      })
      if (error) throw error

      // 訪問を記録したら「行った」に自動更新
      if (shop.status !== 'visited') {
        await supabase
          .from('shops')
          .update({ status: 'visited' })
          .eq('id', shop.id)
        onChanged()
      }

      setVisitFormOpen(false)
      setVisitDate(today())
      setVisitMemo('')
      await loadRecords()
    } catch (err) {
      setError(err instanceof Error ? err.message : '記録に失敗しました')
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteVisit = async (visit: Visit) => {
    if (!window.confirm('この訪問記録を削除しますか?')) return
    await supabase.from('visits').delete().eq('id', visit.id)
    await loadRecords()
  }

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setBusy(true)
    setError(null)
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('ログインしていません')

      const { blob, ext, contentType } = await prepareImageForUpload(file)
      const path = `${user.id}/${shop.id}/${crypto.randomUUID()}.${ext}`

      const { error: uploadError } = await supabase.storage
        .from('photos')
        .upload(path, blob, { contentType })
      if (uploadError) throw uploadError

      const { error: insertError } = await supabase
        .from('photos')
        .insert({ shop_id: shop.id, storage_path: path })
      if (insertError) throw insertError

      await loadRecords()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'アップロードに失敗しました')
    } finally {
      setBusy(false)
    }
  }

  const handleDeletePhoto = async (photo: PhotoWithUrl) => {
    if (!window.confirm('この写真を削除しますか?')) return
    await supabase.storage.from('photos').remove([photo.storage_path])
    await supabase.from('photos').delete().eq('id', photo.id)
    await loadRecords()
  }

  return (
    <div className="shop-detail">
      <div className="shop-form-header">
        <div>
          <strong>{shop.name}</strong>
          <span className="shop-detail-status">
            {shop.genres && (
              <span
                className="genre-chip"
                style={{ background: shop.genres.color }}
              >
                {shop.genres.name}
              </span>
            )}
            {STATUS_LABELS[shop.status as ShopStatus]}
            {shop.rating && ` ${'★'.repeat(shop.rating)}`}
          </span>
        </div>
        <button type="button" className="text-button" onClick={onClose}>
          閉じる
        </button>
      </div>

      <section>
        <div className="shop-detail-section-header">
          <h3>訪問履歴</h3>
          <button
            type="button"
            className="text-button"
            onClick={() => setVisitFormOpen(!visitFormOpen)}
          >
            + 訪問を記録
          </button>
        </div>

        {visitFormOpen && (
          <div className="visit-form">
            <input
              type="date"
              value={visitDate}
              max={today()}
              onChange={(e) => setVisitDate(e.target.value)}
            />
            <input
              type="text"
              placeholder="メモ(何を食べた など)"
              value={visitMemo}
              onChange={(e) => setVisitMemo(e.target.value)}
            />
            <button
              type="button"
              className="primary-button"
              disabled={busy || !visitDate}
              onClick={() => void handleAddVisit()}
            >
              記録する
            </button>
          </div>
        )}

        {visits.length === 0 && !visitFormOpen && (
          <p className="shop-detail-empty">まだ訪問記録がありません</p>
        )}
        <ul className="visit-list">
          {visits.map((v) => (
            <li key={v.id}>
              <span className="visit-date">{v.visited_on}</span>
              <span className="visit-memo">{v.memo}</span>
              <button
                type="button"
                className="text-button danger"
                onClick={() => void handleDeleteVisit(v)}
                aria-label="訪問記録を削除"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className="shop-detail-section-header">
          <h3>写真</h3>
          <label className="text-button photo-upload-label">
            + 写真を追加
            <input
              type="file"
              accept="image/*"
              onChange={(e) => void handleUpload(e)}
              disabled={busy}
              hidden
            />
          </label>
        </div>

        {photos.length === 0 && (
          <p className="shop-detail-empty">まだ写真がありません</p>
        )}
        <div className="photo-grid">
          {photos.map((p) => (
            <div key={p.id} className="photo-item">
              <img src={p.url} alt="" loading="lazy" />
              <button
                type="button"
                onClick={() => void handleDeletePhoto(p)}
                aria-label="写真を削除"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </section>

      {busy && <p className="shop-detail-empty">処理中…</p>}
      {error && <p className="form-error">{error}</p>}
    </div>
  )
}
