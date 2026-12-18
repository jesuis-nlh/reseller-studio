/**
 * Photo cleanup that keeps the product honest: background removal, framing,
 * exposure/colour balance and light sharpening. It never paints over the
 * product itself, so defects stay visible (required to describe goods truthfully).
 */
export interface ProcessOptions {
  removeBackground: boolean
  background: 'white' | 'light-grey'
  /** Output size; 3:4 portrait fits Vinted and Leboncoin galleries. */
  width?: number
  height?: number
  onProgress?: (label: string) => void
}

const BG_COLORS = { white: '#ffffff', 'light-grey': '#f2f2f2' } as const

export async function processPhoto(input: Blob, opts: ProcessOptions): Promise<Blob> {
  const W = opts.width ?? 1200
  const H = opts.height ?? 1600
  let source: Blob = input

  if (opts.removeBackground) {
    opts.onProgress?.('Đang tách nền (lần đầu sẽ tải mô hình ~40 MB)…')
    // Loaded lazily: the model and its WASM runtime are large.
    const { removeBackground } = await import('@imgly/background-removal')
    source = await removeBackground(input, {
      model: 'isnet_fp16',
      output: { format: 'image/png' },
    })
  }

  opts.onProgress?.('Đang căn khung, cân sáng, làm nét…')
  const bitmap = await createImageBitmap(source)
  const canvas = new OffscreenCanvasOrCanvas(W, H)
  const ctx = canvas.ctx

  ctx.fillStyle = BG_COLORS[opts.background]
  ctx.fillRect(0, 0, W, H)

  if (opts.removeBackground) {
    // Fit the cut-out product inside 86 % of the frame, centred.
    const box = alphaBoundingBox(bitmap)
    const scale = Math.min((W * 0.86) / box.w, (H * 0.86) / box.h)
    const dw = box.w * scale
    const dh = box.h * scale
    ctx.drawImage(bitmap, box.x, box.y, box.w, box.h, (W - dw) / 2, (H - dh) / 2, dw, dh)
  } else {
    // Cover-crop the original photo to the output ratio.
    const scale = Math.max(W / bitmap.width, H / bitmap.height)
    const dw = bitmap.width * scale
    const dh = bitmap.height * scale
    ctx.drawImage(bitmap, (W - dw) / 2, (H - dh) / 2, dw, dh)
  }
  bitmap.close()

  const img = ctx.getImageData(0, 0, W, H)
  autoLevels(img.data)
  unsharpMask(img, 0.5)
  ctx.putImageData(img, 0, 0)

  return canvas.toJpeg(0.9)
}

/** Bounding box of pixels with alpha > 8; falls back to the whole image. */
function alphaBoundingBox(bitmap: ImageBitmap) {
  const c = new OffscreenCanvasOrCanvas(bitmap.width, bitmap.height)
  c.ctx.drawImage(bitmap, 0, 0)
  const { data, width, height } = c.ctx.getImageData(0, 0, bitmap.width, bitmap.height)
  let minX = width, minY = height, maxX = -1, maxY = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) return { x: 0, y: 0, w: width, h: height }
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
}

/**
 * Per-channel stretch between the 0.5th and 99.5th percentiles, with the gain
 * capped so a deliberately dark or bright product is not distorted.
 */
export function autoLevels(px: Uint8ClampedArray) {
  const hist = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)]
  for (let i = 0; i < px.length; i += 4) {
    hist[0][px[i]]++
    hist[1][px[i + 1]]++
    hist[2][px[i + 2]]++
  }
  const total = px.length / 4
  const luts = hist.map((h) => {
    let lo = 0, hi = 255, acc = 0
    for (let v = 0; v < 256; v++) { acc += h[v]; if (acc > total * 0.005) { lo = v; break } }
    acc = 0
    for (let v = 255; v >= 0; v--) { acc += h[v]; if (acc > total * 0.005) { hi = v; break } }
    const gain = Math.min(255 / Math.max(hi - lo, 1), 1.6)
    const lut = new Uint8ClampedArray(256)
    for (let v = 0; v < 256; v++) lut[v] = (v - lo) * gain
    return lut
  })
  for (let i = 0; i < px.length; i += 4) {
    px[i] = luts[0][px[i]]
    px[i + 1] = luts[1][px[i + 1]]
    px[i + 2] = luts[2][px[i + 2]]
  }
}

/** Unsharp mask with a 3x3 box blur: out = orig + amount * (orig - blur). */
export function unsharpMask(img: ImageData, amount: number) {
  const { data, width, height } = img
  const src = new Uint8ClampedArray(data)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = (y * width + x) * 4
      for (let c = 0; c < 3; c++) {
        let sum = 0
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) sum += src[i + (dy * width + dx) * 4 + c]
        data[i + c] = src[i + c] + amount * (src[i + c] - sum / 9)
      }
    }
  }
}

/** Small wrapper so the code runs where OffscreenCanvas is missing (older Safari). */
class OffscreenCanvasOrCanvas {
  private canvas: OffscreenCanvas | HTMLCanvasElement
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

  constructor(w: number, h: number) {
    if (typeof OffscreenCanvas !== 'undefined') {
      this.canvas = new OffscreenCanvas(w, h)
    } else {
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      this.canvas = c
    }
    const ctx = this.canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('Canvas 2D không khả dụng trên trình duyệt này')
    this.ctx = ctx as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
  }

  toJpeg(quality: number): Promise<Blob> {
    if (this.canvas instanceof HTMLCanvasElement) {
      const c = this.canvas
      return new Promise((resolve, reject) =>
        c.toBlob((b) => (b ? resolve(b) : reject(new Error('Xuất ảnh thất bại'))), 'image/jpeg', quality),
      )
    }
    return this.canvas.convertToBlob({ type: 'image/jpeg', quality })
  }
}
