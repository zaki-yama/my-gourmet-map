import { useMap } from '@vis.gl/react-google-maps'

type Props = {
  onLocate: () => void
}

/** ズームボタンと現在地ボタン */
export function MapControls({ onLocate }: Props) {
  const map = useMap()

  const zoomBy = (delta: number) => {
    if (!map) return
    map.setZoom(Math.round(map.getZoom() ?? 14) + delta)
  }

  return (
    <>
      <div className="zoom-controls">
        <button type="button" aria-label="拡大" onClick={() => zoomBy(1)}>
          ＋
        </button>
        <button type="button" aria-label="縮小" onClick={() => zoomBy(-1)}>
          −
        </button>
      </div>
      <button
        type="button"
        className="locate-button"
        aria-label="現在地へ移動"
        onClick={onLocate}
      >
        ◎
      </button>
    </>
  )
}
