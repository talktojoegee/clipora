import {
  exportSize,
  STYLE_PROFILES,
  type ThumbnailEmotion,
  type ThumbnailMatchMode,
  type ThumbnailModel,
  type ThumbnailRatio,
  type ThumbnailStyleName,
} from '@renderer/data/thumbnail-design'
import { logoBox, type LogoPosition } from '@renderer/stores/brand-store'

export interface ThumbnailPaint {
  style: ThumbnailStyleName
  emotion: ThumbnailEmotion
  ratio: ThumbnailRatio
  model: ThumbnailModel
  headline: string
  includeText: boolean
  subheadline: string
  badge: string
  byline: string
  mainUrl: string | null
  referenceUrl: string | null
  matchMode: ThumbnailMatchMode
  personUrl: string | null
  productUrl: string | null
  objectUrl: string | null
  logoUrl: string | null
  logoPosition?: LogoPosition
  variation: number
  scale?: number
}

function emotionWash(emotion: ThumbnailEmotion, fallback: string): string {
  if (emotion === 'Curious') return '#1d3558'
  if (emotion === 'Excited') return '#6e2418'
  if (emotion === 'Surprised') return '#4c1d5a'
  if (emotion === 'Inspired') return '#1d4a32'
  return fallback
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = url
  })
}

function drawCover(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  dx: number,
  dy: number,
  width: number,
  height: number,
  focus: 'left' | 'center' | 'right',
): void {
  const scale = Math.max(width / image.width, height / image.height)
  const drawnWidth = image.width * scale
  const drawnHeight = image.height * scale
  const x = focus === 'left' ? dx : focus === 'right' ? dx + width - drawnWidth : dx + (width - drawnWidth) / 2
  ctx.drawImage(image, x, dy + (height - drawnHeight) / 2, drawnWidth, drawnHeight)
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, limit: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines.slice(0, limit)
}

export async function paintThumbnail(paint: ThumbnailPaint): Promise<string> {
  const profile = STYLE_PROFILES[paint.style]
  const hasPhoto = Boolean(paint.mainUrl || paint.personUrl || paint.productUrl || paint.objectUrl || paint.referenceUrl)
  const { width, height } = exportSize(paint.model, paint.ratio, hasPhoto, paint.scale ?? 1)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This thumbnail could not be drawn.')

  const gradient = ctx.createLinearGradient(0, 0, width, height)
  gradient.addColorStop(0, profile.from)
  gradient.addColorStop(1, emotionWash(paint.emotion, profile.to))
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)

  const [main, reference, person, product, object, logo] = await Promise.all([
    paint.mainUrl ? loadImage(paint.mainUrl) : Promise.resolve(null),
    paint.referenceUrl ? loadImage(paint.referenceUrl) : Promise.resolve(null),
    paint.personUrl ? loadImage(paint.personUrl) : Promise.resolve(null),
    paint.productUrl ? loadImage(paint.productUrl) : Promise.resolve(null),
    paint.objectUrl ? loadImage(paint.objectUrl) : Promise.resolve(null),
    paint.logoUrl ? loadImage(paint.logoUrl) : Promise.resolve(null),
  ])

  const cover = main ?? person ?? product ?? object
  const layout = paint.variation % 4
  const focus = layout === 2 ? 'left' : layout === 1 ? 'right' : 'center'
  if (reference && (paint.matchMode === 'style' || paint.matchMode === 'both' || !cover)) {
    ctx.globalAlpha = cover ? 0.35 : 0.85
    drawCover(ctx, reference, 0, 0, width, height, paint.matchMode === 'layout' ? 'center' : focus)
    ctx.globalAlpha = 1
  }
  if (cover) drawCover(ctx, cover, 0, 0, width, height, focus)

  const shade = ctx.createLinearGradient(0, height * 0.35, 0, height)
  shade.addColorStop(0, 'rgba(0,0,0,0)')
  shade.addColorStop(1, 'rgba(0,0,0,0.72)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, width, height)

  if (paint.style === 'Comparison / Before-After') {
    ctx.fillStyle = 'rgba(0,0,0,0.28)'
    ctx.fillRect(0, 0, width / 2, height)
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.fillRect(width / 2 - 2, height * 0.12, 4, height * 0.76)
  }
  if (reference && paint.matchMode === 'layout' && layout === 0) {
    ctx.fillStyle = 'rgba(6,8,14,0.46)'
    ctx.fillRect(0, 0, width * 0.46, height)
  }

  const pad = Math.round(width * 0.055)
  if (paint.includeText && paint.badge.trim()) {
    ctx.font = `700 ${Math.round(width * 0.028)}px Inter, Arial, sans-serif`
    const badge = paint.badge.trim().toUpperCase()
    const badgeWidth = ctx.measureText(badge).width + pad
    ctx.fillStyle = '#f6c84b'
    roundRect(ctx, pad, pad, badgeWidth, Math.round(width * 0.055), Math.round(width * 0.02))
    ctx.fill()
    ctx.fillStyle = '#14120c'
    ctx.textBaseline = 'middle'
    ctx.fillText(badge, pad + pad / 2, pad + Math.round(width * 0.028))
  }

  if (paint.includeText && paint.headline.trim()) {
    const size = Math.round(width * (layout === 1 ? 0.092 : 0.078))
    ctx.font = `900 ${size}px ${profile.font}`
    ctx.textBaseline = 'top'
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = 'rgba(0,0,0,0.75)'
    ctx.shadowBlur = Math.round(width * 0.012)
    ctx.shadowOffsetY = Math.round(width * 0.004)
    const maxWidth = layout === 2 ? width * 0.48 : width - pad * 2
    const lines = wrap(ctx, paint.headline.trim().toUpperCase(), maxWidth, 4)
    const x = layout === 2 ? width - pad - maxWidth : pad
    const block = lines.length * size * 1.05
    const y = layout === 1 ? pad * 2.2 : height - pad * 2.2 - block - (paint.subheadline ? size * 0.7 : 0)
    lines.forEach((line, index) => ctx.fillText(line, x, y + index * size * 1.05))
    ctx.shadowColor = 'transparent'
    if (paint.subheadline.trim()) {
      ctx.font = `650 ${Math.round(size * 0.38)}px ${profile.font}`
      ctx.fillStyle = 'rgba(255,255,255,0.92)'
      const sub = wrap(ctx, paint.subheadline.trim(), maxWidth, 2)
      sub.forEach((line, index) => ctx.fillText(line, x, y + block + 8 + index * size * 0.42))
    }
  }

  if (paint.includeText && paint.byline.trim()) {
    ctx.font = `700 ${Math.round(width * 0.028)}px Inter, Arial, sans-serif`
    ctx.fillStyle = 'rgba(8,10,16,0.62)'
    const text = paint.byline.trim()
    const boxWidth = ctx.measureText(text).width + pad
    const boxHeight = Math.round(width * 0.05)
    const y = height - pad - boxHeight
    roundRect(ctx, pad, y, boxWidth, boxHeight, 8)
    ctx.fill()
    ctx.fillStyle = '#ffffff'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, pad + pad / 2, y + boxHeight / 2)
  }

  const inset = person && main ? person : product && (main || person) ? product : object && (main || person || product) ? object : null
  if (inset) {
    const side = Math.round(width * 0.22)
    const x = width - pad - side
    const y = pad
    ctx.save()
    ctx.beginPath()
    ctx.arc(x + side / 2, y + side / 2, side / 2, 0, Math.PI * 2)
    ctx.clip()
    drawCover(ctx, inset, x, y, side, side, 'center')
    ctx.restore()
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(x + side / 2, y + side / 2, side / 2, 0, Math.PI * 2)
    ctx.stroke()
  }

  if (logo) {
    const side = Math.round(width * 0.12)
    const { x, y } = logoBox(paint.logoPosition ?? 'bottom-right', width, height, side, pad)
    ctx.drawImage(logo, x, y, side, side)
  }

  return canvas.toDataURL('image/png')
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + width, y, x + width, y + height, radius)
  ctx.arcTo(x + width, y + height, x, y + height, radius)
  ctx.arcTo(x, y + height, x, y, radius)
  ctx.arcTo(x, y, x + width, y, radius)
  ctx.closePath()
}
