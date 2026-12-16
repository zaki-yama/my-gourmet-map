import { useMap } from '@vis.gl/react-google-maps'
import { useEffect } from 'react'
import type { LatLng } from '../../types'

type Props = {
  target: LatLng | null
  /** 地図に重なるパネル(登録フォーム等)のセレクタ。その下に隠れない位置へ寄せる */
  panelSelector: string
}

/**
 * 登録・編集フォームを開いたとき、対象の店の位置を「パネルに隠れていない地図の中央」へ移動する。
 * スマホでは下部シート、PCでは左サイドパネルの分だけ中心をずらす。
 */
export function FocusOnPosition({ target, panelSelector }: Props) {
  const map = useMap()
  const lat = target?.lat
  const lng = target?.lng

  useEffect(() => {
    if (!map || lat === undefined || lng === undefined) return
    if ((map.getZoom() ?? 0) < 16) map.setZoom(16)

    const projection = map.getProjection()
    const panel = document.querySelector(panelSelector)
    if (!projection || !panel) {
      map.panTo({ lat, lng })
      return
    }

    // パネルに覆われていない領域の中心に店が来るよう、地図の中心をピクセル単位でずらす
    const rect = panel.getBoundingClientRect()
    const isSidePanel = rect.height >= window.innerHeight * 0.9
    const offsetX = isSidePanel ? -rect.width / 2 : 0
    const offsetY = isSidePanel ? 0 : rect.height / 2

    const scale = 2 ** (map.getZoom() ?? 16)
    const point = projection.fromLatLngToPoint(new google.maps.LatLng(lat, lng))
    if (!point) {
      map.panTo({ lat, lng })
      return
    }
    const center = projection.fromPointToLatLng(
      new google.maps.Point(point.x + offsetX / scale, point.y + offsetY / scale),
    )
    map.panTo(center ?? { lat, lng })
  }, [map, lat, lng, panelSelector])

  return null
}
