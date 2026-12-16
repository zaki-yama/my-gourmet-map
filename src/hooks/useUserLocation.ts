import { useState } from 'react'
import type { LatLng } from '../types'

/** 端末の現在地を取得する。取得できたら onLocated を呼ぶ */
export function useUserLocation(onLocated: (pos: LatLng) => void) {
  const [userPos, setUserPos] = useState<LatLng | null>(null)

  const locate = () => {
    if (!navigator.geolocation) {
      window.alert('この端末では位置情報を利用できません')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude }
        setUserPos(p)
        onLocated(p)
      },
      () =>
        window.alert(
          '現在地を取得できませんでした。位置情報の許可を確認してください。',
        ),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return { userPos, locate }
}
