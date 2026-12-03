import { resolveStyle, type TypeStyle } from '@renderer/data/type-style'
import type { BrandKit, LogoPosition } from '@renderer/stores/brand-store'

export interface OverlaySprite {
  dataBase64: string
  x: number
  y: number
  startMs: number
  endMs: number
}

const PREVIEW_REF_W = 360

export function exportFrameSize(aspect: '9:16' | '1:1' | '16:9'): { width: number; height: number } {
  if (aspect === '16:9') return { width: 1920, height: 1080 }
  if (aspect === '1:1') return { width: 1080, height: 1080 }
  return { width: 1080, height: 1920 }
}

function readImageElement(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = url
  })
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '')
    reader.onerror = () => reject(reader.error ?? new Error('The image could not be read.'))
    reader.readAsDataURL(blob)
  })
}

/**
 * Decode any Studio image URL into an element that will not taint a canvas.
 * clipora-media / blob URLs taint toDataURL unless we re-encode through a data URL first.
 */
export async function loadImage(url: string): Promise<HTMLImageElement | null> {
  const source = url.trim()
  if (!source) return null
  if (source.startsWith('data:')) return readImageElement(source)
  try {
    const response = await fetch(source)
    if (!response.ok) return null
    const blob = await response.blob()
    if (blob.size < 1) return null
    const dataUrl = await blobToDataUrl(blob)
    if (!dataUrl.startsWith('data:')) return null
    return readImageElement(dataUrl)
  } catch {
    return readImageElement(source)
  }
}

function canvasPngBase64(canvas: HTMLCanvasElement): string {
  try {
    const dataUrl = canvas.toDataURL('image/png')
    const comma = dataUrl.indexOf(',')
    return comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  } catch {
    throw new Error('This image could not be burned into the download. Try placing it again from Uploads or Gallery.')
  }
}

function paintRgba(color: string, opacity: number): string {
  if (opacity <= 0) return 'rgba(0,0,0,0)'
  const hex = /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#000000'
  const red = Number.parseInt(hex.slice(1, 3), 16)
  const green = Number.parseInt(hex.slice(3, 5), 16)
  const blue = Number.parseInt(hex.slice(5, 7), 16)
  return `rgba(${red}, ${green}, ${blue}, ${Math.min(100, Math.max(0, opacity)) / 100})`
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + width, y, x + width, y + height, r)
  ctx.arcTo(x + width, y + height, x, y + height, r)
  ctx.arcTo(x, y + height, x, y, r)
  ctx.arcTo(x, y, x + width, y, r)
  ctx.closePath()
}

/** Rasterize a Studio text/caption line the same way PlacedLine looks on preview. */
export function renderTextSprite(
  text: string,
  style: TypeStyle,
  frameW: number,
  frameH: number,
  startMs: number,
  endMs: number,
): OverlaySprite | null {
  const raw = text.trim()
  if (!raw || endMs <= startMs) return null
  const scale = frameW / PREVIEW_REF_W
  const fontSize = Math.max(12, Math.round(style.fontSize * scale))
  const padX = Math.round(12 * scale)
  const padY = Math.round(8 * scale)
  const letterSpacing = style.letterSpacing * scale
  const display = style.uppercase ? raw.toUpperCase() : raw
  const lines = display.split(/\n/).map((line) => line.trimEnd()).filter((line, _i, all) => line || all.length === 1)
  const weight = style.bold ? 700 : 450
  const font = `${style.italic ? 'italic ' : ''}${weight} ${fontSize}px ${style.fontFamily}`

  const measure = document.createElement('canvas').getContext('2d')
  if (!measure) return null
  measure.font = font
  const lineWidths = lines.map((line) => {
    if (letterSpacing === 0) return measure.measureText(line).width
    return [...line].reduce((sum, char, index) => sum + measure.measureText(char).width + (index > 0 ? letterSpacing : 0), 0)
  })
  const textW = Math.max(1, ...lineWidths)
  const lineHeight = fontSize * 1.2
  const textH = Math.max(lineHeight, lines.length * lineHeight)
  const boxW = Math.ceil(textW + padX * 2)
  const boxH = Math.ceil(textH + padY * 2)
  const radius = Math.round(style.radius * scale)

  const canvas = document.createElement('canvas')
  canvas.width = boxW
  canvas.height = boxH
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  if (style.fillOpacity > 0) {
    ctx.fillStyle = paintRgba(style.background, style.fillOpacity)
    roundRect(ctx, 0, 0, boxW, boxH, radius)
    ctx.fill()
  }
  if (style.borderWidth > 0 && style.borderOpacity > 0) {
    ctx.strokeStyle = paintRgba(style.borderColor, style.borderOpacity)
    ctx.lineWidth = Math.max(1, style.borderWidth * scale)
    roundRect(ctx, ctx.lineWidth / 2, ctx.lineWidth / 2, boxW - ctx.lineWidth, boxH - ctx.lineWidth, Math.max(0, radius - ctx.lineWidth / 2))
    ctx.stroke()
  }

  ctx.font = font
  ctx.fillStyle = style.color
  ctx.textBaseline = 'top'
  const decoration = [style.underline ? 'underline' : '', style.strike ? 'line-through' : ''].filter(Boolean).join(' ')
  ctx.textAlign = 'left'

  lines.forEach((line, index) => {
    const lineW = lineWidths[index] ?? 0
    let x =
      style.align === 'center' ? (boxW - lineW) / 2
      : style.align === 'right' ? boxW - padX - lineW
      : padX
    const y = padY + index * lineHeight
    if (letterSpacing === 0) {
      ctx.fillText(line, x, y)
    } else {
      for (const char of line) {
        ctx.fillText(char, x, y)
        x += ctx.measureText(char).width + letterSpacing
      }
    }
    if (decoration.includes('underline') || decoration.includes('line-through')) {
      ctx.strokeStyle = style.color
      ctx.lineWidth = Math.max(1, fontSize * 0.06)
      if (decoration.includes('underline')) {
        const uy = y + fontSize * 0.95
        ctx.beginPath()
        ctx.moveTo(style.align === 'left' ? padX : x - lineW, uy)
        ctx.lineTo((style.align === 'left' ? padX : x - lineW) + lineW, uy)
        ctx.stroke()
      }
      if (decoration.includes('line-through')) {
        const sy = y + fontSize * 0.55
        const left = style.align === 'right' ? boxW - padX - lineW : style.align === 'center' ? (boxW - lineW) / 2 : padX
        ctx.beginPath()
        ctx.moveTo(left, sy)
        ctx.lineTo(left + lineW, sy)
        ctx.stroke()
      }
    }
  })

  const centerX = (style.x / 100) * frameW
  const centerY = (style.y / 100) * frameH
  const x = Math.round(Math.min(frameW - boxW, Math.max(0, centerX - boxW / 2)))
  const y = Math.round(Math.min(frameH - boxH, Math.max(0, centerY - boxH / 2)))

  return {
    dataBase64: canvasPngBase64(canvas),
    x,
    y,
    startMs: Math.max(0, Math.round(startMs)),
    endMs: Math.max(Math.round(startMs) + 1, Math.round(endMs)),
  }
}

/** Full-frame still for the image lane, letterboxed like the Studio preview. */
export async function renderImageSprite(
  url: string,
  frameW: number,
  frameH: number,
  startMs: number,
  endMs: number,
): Promise<OverlaySprite | null> {
  if (!url.trim() || endMs <= startMs) return null
  const image = await loadImage(url)
  if (!image || image.width < 1 || image.height < 1) return null
  const scale = Math.min(frameW / image.width, frameH / image.height)
  const drawW = Math.max(1, Math.round(image.width * scale))
  const drawH = Math.max(1, Math.round(image.height * scale))
  const canvas = document.createElement('canvas')
  canvas.width = frameW
  canvas.height = frameH
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, frameW, frameH)
  ctx.drawImage(image, Math.round((frameW - drawW) / 2), Math.round((frameH - drawH) / 2), drawW, drawH)
  return {
    dataBase64: canvasPngBase64(canvas),
    x: 0,
    y: 0,
    startMs: Math.max(0, Math.round(startMs)),
    endMs: Math.max(Math.round(startMs) + 1, Math.round(endMs)),
  }
}

/** Brand logo/name as a full-duration sprite using the Brand kit position. */
export async function renderBrandSprite(
  brand: BrandKit,
  frameW: number,
  frameH: number,
  durationMs: number,
): Promise<OverlaySprite | null> {
  if (!brand.autoEmbed || durationMs <= 0) return null
  const src = brand.primaryLogo || brand.secondaryLogo
  const name = brand.name.trim()
  if (!src && !name) return null

  const pad = Math.round(frameW * 0.035)
  let canvas: HTMLCanvasElement
  let sideW: number
  let sideH: number

  if (src) {
    const image = await loadImage(src)
    if (!image) return null
    const maxSide = Math.round(frameW * 0.18)
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height))
    sideW = Math.max(1, Math.round(image.width * scale))
    sideH = Math.max(1, Math.round(image.height * scale))
    canvas = document.createElement('canvas')
    canvas.width = sideW
    canvas.height = sideH
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(image, 0, 0, sideW, sideH)
  } else {
    const fontSize = Math.round(frameW * 0.045)
    const font = `700 ${fontSize}px Inter, Arial, sans-serif`
    const measure = document.createElement('canvas').getContext('2d')
    if (!measure) return null
    measure.font = font
    const label = name.slice(0, 48)
    sideW = Math.ceil(measure.measureText(label).width)
    sideH = Math.ceil(fontSize * 1.2)
    canvas = document.createElement('canvas')
    canvas.width = sideW
    canvas.height = sideH
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.font = font
    ctx.fillStyle = brand.primaryColor || '#ec6028'
    ctx.textBaseline = 'top'
    ctx.fillText(label, 0, 0)
  }

  const position: LogoPosition = brand.logoPosition
  const placed =
    position.endsWith('left') ? { x: pad, y: position.startsWith('top') ? pad : frameH - pad - sideH }
    : position.endsWith('right') ? { x: frameW - pad - sideW, y: position.startsWith('top') ? pad : frameH - pad - sideH }
    : { x: Math.round((frameW - sideW) / 2), y: position.startsWith('top') ? pad : frameH - pad - sideH }

  return {
    dataBase64: canvasPngBase64(canvas),
    x: Math.round(Math.min(frameW - sideW, Math.max(0, placed.x))),
    y: Math.round(Math.min(frameH - sideH, Math.max(0, placed.y))),
    startMs: 0,
    endMs: Math.max(1, Math.round(durationMs)),
  }
}

export function resolveOverlayStyle(style: Partial<TypeStyle> | undefined, kind: 'caption' | 'text'): TypeStyle {
  return resolveStyle(style, kind)
}
