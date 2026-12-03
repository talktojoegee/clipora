import {
  QUOTE_STYLE_PROFILES,
  prepareQuoteText,
  quoteExportSize,
  type QuoteAlign,
  type QuoteBackground,
  type QuoteRatio,
  type QuoteStyleName,
  type QuoteTypography,
} from '@renderer/data/quote-design'
import { logoBox, type LogoPosition } from '@renderer/stores/brand-store'

export interface QuotePaint {
  style: QuoteStyleName
  background: QuoteBackground
  ratio: QuoteRatio
  text: string
  authorName: string
  authorTitle: string
  organization: string
  brandName: string
  logoUrl: string | null
  logoPosition?: LogoPosition
  photoUrl: string | null
  showAuthor: boolean
  showTitle: boolean
  showOrganization: boolean
  showPhoto: boolean
  brandAccent: string
  typography: QuoteTypography
  variation: number
  scale?: number
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = url
  })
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

function withAlpha(color: string, alpha: number): string {
  if (color.startsWith('#') && color.length === 7) {
    const r = Number.parseInt(color.slice(1, 3), 16)
    const g = Number.parseInt(color.slice(3, 5), 16)
    const b = Number.parseInt(color.slice(5, 7), 16)
    return `rgba(${r},${g},${b},${alpha})`
  }
  return color
}

function textX(align: QuoteAlign, left: number, width: number, measured: number): number {
  if (align === 'center') return left + (width - measured) / 2
  if (align === 'right') return left + width - measured
  return left
}

function fillSpacedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number,
  align: QuoteAlign,
  boxWidth: number,
): void {
  if (Math.abs(spacing) < 0.01) {
    const measured = ctx.measureText(text).width
    ctx.fillText(text, textX(align, x, boxWidth, measured), y)
    return
  }
  const chars = [...text]
  const widths = chars.map((char) => ctx.measureText(char).width)
  const total = widths.reduce((sum, value) => sum + value, 0) + spacing * Math.max(0, chars.length - 1)
  let cursor = textX(align, x, boxWidth, total)
  chars.forEach((char, index) => {
    ctx.fillText(char, cursor, y)
    cursor += (widths[index] ?? 0) + spacing
  })
}

function paintBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  background: QuoteBackground,
  from: string,
  to: string,
  accent: string,
  variation: number,
): void {
  const layout = variation % 4

  if (background === 'Solid') {
    ctx.fillStyle = from
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = withAlpha(to, 0.45)
    ctx.fillRect(0, height * 0.62, width, height * 0.38)
    return
  }

  if (background === 'Diagonal') {
    const gradient = ctx.createLinearGradient(0, height, width, 0)
    gradient.addColorStop(0, from)
    gradient.addColorStop(0.45, accent)
    gradient.addColorStop(1, to)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = withAlpha('#000000', 0.18)
    ctx.beginPath()
    ctx.moveTo(0, height * 0.2)
    ctx.lineTo(width, 0)
    ctx.lineTo(width, height * 0.35)
    ctx.lineTo(0, height * 0.55)
    ctx.closePath()
    ctx.fill()
    return
  }

  if (background === 'Spotlight') {
    ctx.fillStyle = from
    ctx.fillRect(0, 0, width, height)
    const spot = ctx.createRadialGradient(width * 0.5, height * 0.22, width * 0.02, width * 0.5, height * 0.35, width * 0.75)
    spot.addColorStop(0, withAlpha(accent, 0.7))
    spot.addColorStop(0.35, withAlpha(to, 0.35))
    spot.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = spot
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = withAlpha('#000000', 0.35)
    ctx.fillRect(0, height * 0.55, width, height * 0.45)
    return
  }

  if (background === 'Aurora') {
    ctx.fillStyle = from
    ctx.fillRect(0, 0, width, height)
    for (let i = 0; i < 4; i += 1) {
      const band = ctx.createLinearGradient(0, height * (0.1 + i * 0.18), width, height * (0.25 + i * 0.18))
      band.addColorStop(0, 'rgba(0,0,0,0)')
      band.addColorStop(0.5, withAlpha(i % 2 === 0 ? accent : to, 0.45))
      band.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = band
      ctx.fillRect(0, 0, width, height)
    }
    return
  }

  if (background === 'Mesh') {
    const gradient = ctx.createLinearGradient(0, 0, width, height)
    gradient.addColorStop(0, from)
    gradient.addColorStop(1, to)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
    ctx.strokeStyle = withAlpha(accent, 0.28)
    ctx.lineWidth = Math.max(2, width * 0.004)
    for (let i = 0; i < 10; i += 1) {
      const y = (height / 9) * i
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.bezierCurveTo(width * 0.25, y + height * 0.08, width * 0.75, y - height * 0.08, width, y + height * 0.02)
      ctx.stroke()
    }
    return
  }

  if (background === 'Grid') {
    ctx.fillStyle = from
    ctx.fillRect(0, 0, width, height)
    ctx.strokeStyle = withAlpha(accent, 0.22)
    ctx.lineWidth = Math.max(2, width * 0.003)
    const step = Math.round(width * 0.08)
    for (let x = 0; x <= width; x += step) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, height)
      ctx.stroke()
    }
    for (let y = 0; y <= height; y += step) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }
    ctx.fillStyle = withAlpha(to, 0.35)
    ctx.fillRect(0, 0, width, height * 0.28)
    return
  }

  if (background === 'Orbs') {
    const gradient = ctx.createLinearGradient(0, 0, width, height)
    gradient.addColorStop(0, from)
    gradient.addColorStop(1, to)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, width, height)
    ctx.fillStyle = withAlpha(accent, 0.42)
    ctx.beginPath()
    ctx.arc(layout === 1 ? width * 0.85 : width * 0.15, height * 0.18, width * 0.34, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = withAlpha('#ffffff', 0.12)
    ctx.beginPath()
    ctx.arc(layout === 2 ? width * 0.18 : width * 0.82, height * 0.78, width * 0.28, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = withAlpha(accent, 0.18)
    ctx.beginPath()
    ctx.arc(width * 0.5, height * 0.55, width * 0.2, 0, Math.PI * 2)
    ctx.fill()
    return
  }

  // Wash (default) — soft vertical wash with strong accent bloom
  const wash = ctx.createLinearGradient(0, 0, 0, height)
  wash.addColorStop(0, from)
  wash.addColorStop(0.55, to)
  wash.addColorStop(1, withAlpha(accent, 0.55))
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, width, height)
  const bloom = ctx.createRadialGradient(width * 0.7, height * 0.15, 0, width * 0.7, height * 0.2, width * 0.55)
  bloom.addColorStop(0, withAlpha(accent, 0.5))
  bloom.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = bloom
  ctx.fillRect(0, 0, width, height)
}

type LayoutKind = 'flush' | 'card' | 'split' | 'banner' | 'frame'

function layoutFor(style: QuoteStyleName): LayoutKind {
  if (style === 'Minimal Card' || style === 'Warm Paper' || style === 'Sandstone' || style === 'Night Glass' || style === 'Ocean Mist') return 'card'
  if (style === 'Bold Statement' || style === 'Neon Pulse') return 'banner'
  if (style === 'Editorial Serif' || style === 'Ink Sketch') return 'frame'
  if (style === 'Sunrise Wash' || style === 'Forest Quiet') return 'split'
  return 'flush'
}

export async function paintQuote(paint: QuotePaint): Promise<string> {
  const profile = QUOTE_STYLE_PROFILES[paint.style]
  const { width, height } = quoteExportSize(paint.ratio, paint.scale ?? 1)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This quote graphic could not be drawn.')

  // Style owns the palette so Soft Gradient ≠ Night Glass ≠ Sandstone.
  const accent = profile.accent
  paintBackground(ctx, width, height, paint.background, profile.from, profile.to, accent, paint.variation)

  const layout = layoutFor(paint.style)
  const pad = Math.round(width * (layout === 'banner' ? 0.07 : 0.085))
  const cardPad = Math.round(width * 0.065)
  let contentX = pad
  let contentW = width - pad * 2
  let cursorY = pad * 1.15
  let ink = paint.typography.color.trim() || profile.ink
  let muted = profile.muted
  const useLightCard = layout === 'card' && Boolean(profile.card)

  if (layout === 'card' && profile.card) {
    const cardX = pad * 0.75
    const cardY = pad * 0.75
    const cardW = width - pad * 1.5
    const cardH = height - pad * 1.5
    ctx.fillStyle = profile.card
    roundRect(ctx, cardX, cardY, cardW, cardH, Math.round(width * (paint.style === 'Night Glass' ? 0.06 : 0.04)))
    ctx.fill()
    if (paint.style === 'Night Glass' || paint.style === 'Ocean Mist') {
      ctx.strokeStyle = withAlpha('#ffffff', 0.22)
      ctx.lineWidth = Math.max(2, width * 0.004)
      ctx.stroke()
    }
    if (paint.style === 'Warm Paper' || paint.style === 'Sandstone') {
      ctx.strokeStyle = withAlpha(accent, 0.35)
      ctx.lineWidth = Math.max(3, width * 0.006)
      roundRect(ctx, cardX + width * 0.02, cardY + width * 0.02, cardW - width * 0.04, cardH - width * 0.04, Math.round(width * 0.02))
      ctx.stroke()
    }
    contentX = cardX + cardPad
    contentW = cardW - cardPad * 2
    cursorY = cardY + cardPad
    ink = paint.typography.color.trim() || profile.ink
    muted = profile.muted
  }

  if (layout === 'frame') {
    ctx.strokeStyle = withAlpha(accent, 0.7)
    ctx.lineWidth = Math.max(4, width * 0.008)
    roundRect(ctx, pad * 0.55, pad * 0.55, width - pad * 1.1, height - pad * 1.1, Math.round(width * 0.02))
    ctx.stroke()
  }

  if (layout === 'split') {
    ctx.fillStyle = withAlpha('#000000', 0.28)
    ctx.fillRect(0, 0, width * 0.42, height)
    contentX = width * 0.48
    contentW = width - contentX - pad
    cursorY = pad * 1.4
  }

  if (layout === 'banner') {
    ctx.fillStyle = withAlpha('#000000', 0.42)
    ctx.fillRect(0, height * 0.28, width, height * 0.44)
    cursorY = height * 0.34
  }

  const type = paint.typography
  const fontFamily = type.fontFamily.trim() || profile.font
  const align = type.align
  const shout = paint.style === 'Bold Statement' || paint.style === 'Neon Pulse'

  ctx.fillStyle = accent
  const markSize = Math.round(width * (shout ? 0.2 : layout === 'frame' ? 0.16 : 0.15))
  ctx.font = `700 ${markSize}px ${profile.markFont}`
  ctx.textBaseline = 'top'
  const mark = paint.style === 'Ink Sketch' ? '»' : '“'
  const markWidth = ctx.measureText(mark).width
  ctx.fillText(mark, textX(align, contentX, contentW, markWidth), cursorY - width * 0.02)
  cursorY += Math.round(width * (shout ? 0.14 : 0.11))

  if (paint.style === 'Neon Pulse') {
    ctx.shadowColor = accent
    ctx.shadowBlur = Math.round(width * 0.03)
  }

  const raw = prepareQuoteText(paint.text, paint.style)
  const display = type.uppercase || shout ? raw.toUpperCase() : raw
  const size = Math.round(width * (shout ? 0.07 : display.length > 180 ? 0.04 : 0.05) * type.sizeScale)
  const weight = type.bold ? (shout ? 900 : 700) : 500
  ctx.font = `${type.italic ? 'italic ' : ''}${weight} ${size}px ${fontFamily}`
  ctx.fillStyle = ink
  const lines = wrap(ctx, display || 'Add a quote or summary to compose this still.', contentW, shout ? 5 : 9)
  const lineHeight = size * type.lineHeight
  const spacingPx = type.letterSpacing * (width / 1080)
  lines.forEach((line, index) => {
    fillSpacedText(ctx, line, contentX, cursorY + index * lineHeight, spacingPx, align, contentW)
  })
  ctx.shadowBlur = 0
  cursorY += lines.length * lineHeight + Math.round(width * 0.045)

  ctx.fillStyle = accent
  if (paint.style === 'Ink Sketch') {
    ctx.fillRect(contentX, cursorY, contentW * 0.35, Math.max(2, width * 0.004))
  } else {
    const ruleW = Math.round(width * (shout ? 0.14 : 0.09))
    roundRect(ctx, textX(align, contentX, contentW, ruleW), cursorY, ruleW, Math.max(3, Math.round(width * 0.007)), 99)
    ctx.fill()
  }
  cursorY += Math.round(width * 0.045)

  const photo = paint.showPhoto && paint.photoUrl ? await loadImage(paint.photoUrl) : null
  const metaLeft = contentX + (photo ? Math.round(width * 0.12) : 0)
  const metaWidth = contentW - (photo ? Math.round(width * 0.12) : 0)
  if (photo) {
    const side = Math.round(width * 0.1)
    const px = contentX
    const py = cursorY
    ctx.save()
    ctx.beginPath()
    ctx.arc(px + side / 2, py + side / 2, side / 2, 0, Math.PI * 2)
    ctx.clip()
    const scale = Math.max(side / photo.width, side / photo.height)
    const dw = photo.width * scale
    const dh = photo.height * scale
    ctx.drawImage(photo, px + (side - dw) / 2, py + (side - dh) / 2, dw, dh)
    ctx.restore()
    ctx.strokeStyle = accent
    ctx.lineWidth = Math.max(2, width * 0.004)
    ctx.beginPath()
    ctx.arc(px + side / 2, py + side / 2, side / 2, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.font = `600 ${Math.round(width * 0.028)}px Inter, Arial, sans-serif`
  let metaY = cursorY + (photo ? Math.round(width * 0.01) : 0)
  if (paint.showAuthor && paint.authorName.trim()) {
    ctx.fillStyle = muted
    const name = paint.authorName.trim().slice(0, 72)
    ctx.fillText(name, textX(align, metaLeft, metaWidth, ctx.measureText(name).width), metaY)
    metaY += Math.round(width * 0.035)
  }
  if (paint.showTitle && paint.authorTitle.trim()) {
    ctx.fillStyle = muted
    const title = paint.authorTitle.trim().slice(0, 80)
    ctx.font = `500 ${Math.round(width * 0.024)}px Inter, Arial, sans-serif`
    ctx.fillText(title, textX(align, metaLeft, metaWidth, ctx.measureText(title).width), metaY)
    metaY += Math.round(width * 0.032)
  }
  if (paint.showOrganization && paint.organization.trim()) {
    ctx.fillStyle = accent
    ctx.font = `600 ${Math.round(width * 0.024)}px Inter, Arial, sans-serif`
    const org = paint.organization.trim().slice(0, 64)
    ctx.fillText(org, textX(align, metaLeft, metaWidth, ctx.measureText(org).width), metaY)
    metaY += Math.round(width * 0.032)
  }
  if (paint.brandName.trim()) {
    // Brand line can use the brand kit color so the style palette stays intact above.
    ctx.fillStyle = paint.brandAccent || accent
    ctx.font = `700 ${Math.round(width * 0.024)}px Inter, Arial, sans-serif`
    const brand = paint.brandName.trim().slice(0, 48)
    ctx.fillText(brand, textX(align, metaLeft, metaWidth, ctx.measureText(brand).width), metaY)
  }

  const logo = paint.logoUrl ? await loadImage(paint.logoUrl) : null
  if (logo) {
    const side = Math.round(width * 0.09)
    const { x, y } = logoBox(paint.logoPosition ?? 'bottom-right', width, height, side, pad)
    ctx.globalAlpha = 0.92
    ctx.drawImage(logo, x, y, side, side)
    ctx.globalAlpha = 1
  }

  // Tiny style chip so outputs are identifiable at a glance.
  ctx.font = `700 ${Math.round(width * 0.018)}px Inter, Arial, sans-serif`
  const chip = `${paint.style} · ${paint.background}`
  const chipW = ctx.measureText(chip).width + width * 0.03
  const chipH = Math.round(width * 0.032)
  const logoPos = paint.logoPosition ?? 'bottom-right'
  const chipLeft = logoPos === 'bottom-left' || logoPos === 'bottom-center'
    ? width - pad * 0.7 - chipW
    : pad * 0.7
  ctx.fillStyle = withAlpha('#000000', useLightCard ? 0.12 : 0.35)
  roundRect(ctx, chipLeft, height - pad * 0.7 - chipH, chipW, chipH, chipH / 2)
  ctx.fill()
  ctx.fillStyle = useLightCard ? withAlpha(profile.ink, 0.7) : 'rgba(255,255,255,0.78)'
  ctx.textBaseline = 'middle'
  ctx.fillText(chip, chipLeft + width * 0.015, height - pad * 0.7 - chipH / 2)

  return canvas.toDataURL('image/png')
}
