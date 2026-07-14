import { useMap } from '@vis.gl/react-google-maps'
import { useEffect } from 'react'

/**
 * ダブルタップ後そのまま上下にドラッグしてズームする(Googleマップアプリ風)。
 * Maps JS APIの標準ジェスチャーにはないためタッチイベントで自前実装する。
 * 下方向ドラッグでズームイン、上方向でズームアウト。
 */
export function DoubleTapDragZoom() {
  const map = useMap()

  useEffect(() => {
    if (!map) return
    // ドラッグ量に応じた滑らかなズームには小数ズームが必要
    map.setOptions({ isFractionalZoomEnabled: true })

    const div = map.getDiv()
    let lastTapTime = 0
    let lastTapX = 0
    let lastTapY = 0
    let dragging = false
    let moved = false
    let startY = 0
    let startZoom = 0

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        dragging = false
        return
      }
      const t = e.touches[0]
      const now = Date.now()
      const isDoubleTap =
        now - lastTapTime < 350 &&
        Math.hypot(t.clientX - lastTapX, t.clientY - lastTapY) < 40
      lastTapTime = now
      lastTapX = t.clientX
      lastTapY = t.clientY
      if (!isDoubleTap) return

      dragging = true
      moved = false
      startY = t.clientY
      startZoom = map.getZoom() ?? 14
      // 2回目のタップ以降は地図側のパン/クリック処理に渡さない
      e.stopPropagation()
      e.preventDefault()
    }

    const onTouchMove = (e: TouchEvent) => {
      if (!dragging || e.touches.length !== 1) return
      const dy = e.touches[0].clientY - startY
      if (Math.abs(dy) > 6) moved = true
      map.setZoom(startZoom + dy / 100)
      e.stopPropagation()
      e.preventDefault()
    }

    const onTouchEnd = (e: TouchEvent) => {
      if (!dragging) return
      // ドラッグせず離した = ただのダブルタップなので1段階ズームイン
      if (!moved) map.setZoom(Math.round((map.getZoom() ?? 14) + 1))
      dragging = false
      lastTapTime = 0
      e.stopPropagation()
    }

    div.addEventListener('touchstart', onTouchStart, {
      capture: true,
      passive: false,
    })
    div.addEventListener('touchmove', onTouchMove, {
      capture: true,
      passive: false,
    })
    div.addEventListener('touchend', onTouchEnd, {
      capture: true,
      passive: false,
    })
    return () => {
      div.removeEventListener('touchstart', onTouchStart, { capture: true })
      div.removeEventListener('touchmove', onTouchMove, { capture: true })
      div.removeEventListener('touchend', onTouchEnd, { capture: true })
    }
  }, [map])

  return null
}
