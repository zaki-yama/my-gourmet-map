import type { PostgrestError } from '@supabase/supabase-js'
import type { ShopWithGenre } from '../types'
import type { GenreFilter, RatingFilter, StatusFilter } from '../components/FilterBar'
import { supabase } from './supabase'

/** 店と、その店に紐づくStorage上の写真を削除する */
export async function deleteShopWithPhotos(
  shopId: string,
): Promise<PostgrestError | null> {
  // Storage上の写真はDBのカスケード削除では消えないため先に消す
  const { data: photoRows } = await supabase
    .from('photos')
    .select('storage_path')
    .eq('shop_id', shopId)
  if (photoRows && photoRows.length > 0) {
    await supabase.storage
      .from('photos')
      .remove(photoRows.map((p) => p.storage_path))
  }

  const { error } = await supabase.from('shops').delete().eq('id', shopId)
  return error
}

export function filterShops(
  shops: ShopWithGenre[],
  filters: {
    status: StatusFilter
    genre: GenreFilter
    rating: RatingFilter
  },
) {
  const { status, genre, rating } = filters
  return shops.filter(
    (s) =>
      (status === 'all' || s.status === status) &&
      (genre === 'all' ||
        (genre === 'none' ? s.genre_id === null : s.genre_id === genre)) &&
      (rating === 'all' || (s.rating ?? 0) >= rating),
  )
}
