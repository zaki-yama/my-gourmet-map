import type { Database } from './lib/database.types'

export type Genre = Database['public']['Tables']['genres']['Row']
export type Shop = Database['public']['Tables']['shops']['Row']
export type ShopWithGenre = Shop & { genres: Genre | null }
export type ShopStatus = 'want_to_go' | 'visited'

export type LatLng = { lat: number; lng: number }

export const STATUS_LABELS: Record<ShopStatus, string> = {
  want_to_go: '行きたい',
  visited: '行った',
}

// 新規ジャンル作成時に順番に割り当てる色
export const GENRE_COLORS = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#14b8a6',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#78716c',
  '#0ea5e9',
]
