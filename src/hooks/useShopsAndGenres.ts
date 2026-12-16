import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Genre, ShopWithGenre } from '../types'

/** 登録済みの店とジャンルを取得する。reload で再取得できる */
export function useShopsAndGenres() {
  const [shops, setShops] = useState<ShopWithGenre[]>([])
  const [genres, setGenres] = useState<Genre[]>([])

  const reload = useCallback(async () => {
    const [shopsRes, genresRes] = await Promise.all([
      supabase
        .from('shops')
        .select('*, genres(*)')
        .order('created_at', { ascending: false }),
      supabase.from('genres').select('*').order('sort_order'),
    ])
    if (shopsRes.data) setShops(shopsRes.data)
    if (genresRes.data) setGenres(genresRes.data)
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  return { shops, genres, reload }
}
