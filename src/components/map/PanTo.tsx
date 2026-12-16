import { useMap } from '@vis.gl/react-google-maps'
import { useEffect } from 'react'
import type { LatLng } from '../../types'

/** リストから選んだ店へ地図を移動させるためのヘルパー */
export function PanTo({ target }: { target: LatLng | null }) {
  const map = useMap()
  useEffect(() => {
    if (map && target) {
      map.panTo(target)
      if ((map.getZoom() ?? 0) < 16) map.setZoom(16)
    }
  }, [map, target])
  return null
}
