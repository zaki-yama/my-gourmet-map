import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

/** 指定した店の最新写真の署名付きURLを取る(吹き出しのヘッダー画像用) */
export function useLatestShopPhotoUrl(shopId: string | null) {
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)

  useEffect(() => {
    setPhotoUrl(null)
    if (!shopId) return
    let cancelled = false
    void (async () => {
      const { data } = await supabase
        .from('photos')
        .select('storage_path')
        .eq('shop_id', shopId)
        .order('created_at', { ascending: false })
        .limit(1)
      const path = data?.[0]?.storage_path
      if (!path || cancelled) return
      const { data: signed } = await supabase.storage
        .from('photos')
        .createSignedUrl(path, 3600)
      if (!cancelled && signed) setPhotoUrl(signed.signedUrl)
    })()
    return () => {
      cancelled = true
    }
  }, [shopId])

  return photoUrl
}
