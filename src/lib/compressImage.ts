// 写真をアップロード前にクライアント側で縮小・JPEG再圧縮する。
// スマホ写真(数MB〜10MB超)をそのまま上げるとStorage容量と表示時の転送量が無駄なので、
// 長辺 MAX_DIMENSION px / JPEG品質 JPEG_QUALITY に落とす。
// ブラウザがデコードできない形式(例: Chrome上のHEIC)は元ファイルをそのまま返す。

const MAX_DIMENSION = 1600
const JPEG_QUALITY = 0.8
const WEB_SAFE = new Set(['image/jpeg', 'image/png', 'image/webp'])

export type PreparedImage = {
  blob: Blob
  ext: string
  contentType: string
}

const decode = async (file: File): Promise<ImageBitmap | HTMLImageElement> => {
  if ('createImageBitmap' in window) {
    try {
      // EXIFの回転情報を反映させる(最近のブラウザはデフォルトでも反映する)
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      // Safari の一部バージョンなどは <img> 経由ならデコードできることがある
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return img
  } finally {
    URL.revokeObjectURL(url)
  }
}

const fallback = (file: File): PreparedImage => ({
  blob: file,
  ext: file.name.split('.').pop()?.toLowerCase() || 'jpg',
  contentType: file.type || 'application/octet-stream',
})

export const prepareImageForUpload = async (
  file: File,
): Promise<PreparedImage> => {
  // GIFはアニメーションが消えるので触らない
  if (file.type === 'image/gif') return fallback(file)

  let source: ImageBitmap | HTMLImageElement
  try {
    source = await decode(file)
  } catch {
    return fallback(file)
  }

  const srcW = 'naturalWidth' in source ? source.naturalWidth : source.width
  const srcH = 'naturalHeight' in source ? source.naturalHeight : source.height
  const scale = Math.min(1, MAX_DIMENSION / Math.max(srcW, srcH))
  const width = Math.round(srcW * scale)
  const height = Math.round(srcH * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    if ('close' in source) source.close()
    return fallback(file)
  }
  // 透過PNGの背景が黒くならないよう白で塗る
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, width, height)
  if ('close' in source) source.close()

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  )
  // 変換に失敗した、または縮小不要で元より大きくなった(既に小さい画像など)場合は元ファイルを使う。
  // HEIC等はどのブラウザでも表示できるようサイズに関わらずJPEGにする。
  if (!blob || (scale === 1 && blob.size >= file.size && WEB_SAFE.has(file.type))) {
    return fallback(file)
  }
  return { blob, ext: 'jpg', contentType: 'image/jpeg' }
}
