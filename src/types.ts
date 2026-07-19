import type { Database } from './lib/database.types'

export type Genre = Database['public']['Tables']['genres']['Row']
export type Shop = Database['public']['Tables']['shops']['Row']
export type Visit = Database['public']['Tables']['visits']['Row']
export type Photo = Database['public']['Tables']['photos']['Row']
export type ShopWithGenre = Shop & { genres: Genre | null }
export type ShopStatus = 'want_to_go' | 'visited'

export type LatLng = { lat: number; lng: number }

// ジャンル未設定の店に使うピンの色
export const DEFAULT_PIN_COLOR = '#9ca3af'

/** 新規登録フォームに渡す下書き。検索経由なら店名などがプリフィルされる */
export type DraftShop = {
  position: LatLng
  name?: string
  address?: string | null
  googlePlaceId?: string
}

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
