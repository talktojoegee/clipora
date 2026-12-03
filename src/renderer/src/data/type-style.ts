import type { CSSProperties } from 'react'

export interface TypeStyle {
  fontFamily: string
  fontSize: number
  bold: boolean
  italic: boolean
  underline: boolean
  strike: boolean
  align: 'left' | 'center' | 'right'
  color: string
  background: string
  letterSpacing: number
  uppercase: boolean
  radius: number
  fillOpacity: number
  borderColor: string
  borderWidth: number
  borderOpacity: number
  x: number
  y: number
}

export interface TypePreset {
  id: string
  name: string
  sample: string
  style: TypeStyle
}

export const typefaces = [
  { id: 'system', label: 'System', family: 'ui-sans-serif, system-ui, sans-serif' },
  { id: 'arial', label: 'Arial', family: 'Arial, Helvetica, sans-serif' },
  { id: 'verdana', label: 'Verdana', family: 'Verdana, Geneva, sans-serif' },
  { id: 'trebuchet', label: 'Trebuchet', family: '"Trebuchet MS", sans-serif' },
  { id: 'georgia', label: 'Georgia', family: 'Georgia, serif' },
  { id: 'times', label: 'Times', family: '"Times New Roman", Times, serif' },
  { id: 'palatino', label: 'Palatino', family: 'Palatino, "Palatino Linotype", serif' },
  { id: 'courier', label: 'Courier', family: '"Courier New", Courier, monospace' },
] as const

export const captionDefaults: TypeStyle = {
  fontFamily: typefaces[0].family,
  fontSize: 16,
  bold: true,
  italic: false,
  underline: false,
  strike: false,
  align: 'center',
  color: '#ffffff',
  background: '#0c0c10',
  letterSpacing: 0,
  uppercase: false,
  radius: 12,
  fillOpacity: 72,
  borderColor: '#ffffff',
  borderWidth: 0,
  borderOpacity: 100,
  x: 50,
  y: 62,
}

export const textDefaults: TypeStyle = {
  fontFamily: typefaces[0].family,
  fontSize: 28,
  bold: true,
  italic: false,
  underline: false,
  strike: false,
  align: 'center',
  color: '#ffffff',
  background: '#000000',
  letterSpacing: 0,
  uppercase: false,
  radius: 0,
  fillOpacity: 0,
  borderColor: '#ffffff',
  borderWidth: 0,
  borderOpacity: 100,
  x: 50,
  y: 18,
}

export const selectedWash = 'border-primary/50 bg-primary/15 text-white'

function captionLook(patch: Partial<TypeStyle>): TypeStyle {
  return { ...captionDefaults, ...patch }
}

function textLook(patch: Partial<TypeStyle>): TypeStyle {
  return { ...textDefaults, ...patch }
}

export const captionPresets: TypePreset[] = [
  { id: 'soft', name: 'Soft', sample: 'Soft', style: captionDefaults },
  { id: 'classic', name: 'Classic', sample: 'Classic', style: captionLook({ fontSize: 17, background: '#000000', fillOpacity: 100, radius: 2 }) },
  { id: 'brand', name: 'Brand', sample: 'Brand', style: captionLook({ background: '#ec6028', fillOpacity: 100, radius: 14 }) },
  { id: 'quiet', name: 'Quiet', sample: 'Quiet', style: captionLook({ bold: false, italic: true, fillOpacity: 0, color: '#f4f4f8', radius: 0 }) },
  { id: 'mono', name: 'Mono', sample: 'Mono', style: captionLook({ fontFamily: typefaces[7].family, bold: false, fontSize: 14, background: '#ffffff', fillOpacity: 10, radius: 8 }) },
  { id: 'outline', name: 'Outline', sample: 'Outline', style: captionLook({ fillOpacity: 0, borderWidth: 1.5, borderColor: '#ffffff', radius: 10 }) },
  { id: 'punch', name: 'Punch', sample: 'Punch', style: captionLook({ uppercase: true, background: '#000000', fillOpacity: 100, letterSpacing: 0.8, fontSize: 15, radius: 6 }) },
  { id: 'lower', name: 'Lower', sample: 'Lower', style: captionLook({ align: 'left', fontSize: 13, fillOpacity: 78, radius: 8 }) },
  { id: 'highlight', name: 'Highlight', sample: 'Highlight', style: captionLook({ color: '#16161c', background: '#ffffff', fillOpacity: 100, radius: 8 }) },
  { id: 'glow', name: 'Glow', sample: 'Glow', style: captionLook({ fillOpacity: 0, borderWidth: 1.5, borderColor: '#ec6028', borderOpacity: 100, radius: 12 }) },
  { id: 'serif', name: 'Serif', sample: 'Serif', style: captionLook({ fontFamily: typefaces[4].family, italic: true, bold: false, fontSize: 18, fillOpacity: 64, radius: 4 }) },
  { id: 'block', name: 'Block', sample: 'Block', style: captionLook({ background: '#111111', fillOpacity: 100, radius: 0, fontSize: 18 }) },
]

export const textPresets: TypePreset[] = [
  { id: 'title', name: 'Title', sample: 'Title', style: textDefaults },
  { id: 'subtitle', name: 'Subtitle', sample: 'Subtitle', style: textLook({ fontSize: 18, bold: false, color: '#d7d7e4' }) },
  { id: 'quote', name: 'Quote', sample: 'Quote', style: textLook({ fontFamily: typefaces[4].family, italic: true, fontSize: 24, bold: false }) },
  { id: 'label', name: 'Label', sample: 'Label', style: textLook({ fontSize: 13, uppercase: true, letterSpacing: 1.4, color: '#ec6028' }) },
  { id: 'note', name: 'Note', sample: 'Note', style: textLook({ fontSize: 15, bold: false, align: 'left', color: '#c8c8d6' }) },
  { id: 'headline', name: 'Headline', sample: 'Headline', style: textLook({ uppercase: true, letterSpacing: 1.8, fontSize: 22 }) },
  { id: 'whisper', name: 'Whisper', sample: 'Whisper', style: textLook({ italic: true, bold: false, fontSize: 16, color: '#d5d5e2' }) },
  { id: 'stamp', name: 'Stamp', sample: 'Stamp', style: textLook({ background: '#ec6028', fillOpacity: 100, color: '#ffffff', fontSize: 16, radius: 999, uppercase: true, letterSpacing: 0.6 }) },
  { id: 'poster', name: 'Poster', sample: 'Poster', style: textLook({ fontSize: 40, letterSpacing: -0.6 }) },
]

const compared = [
  'fontFamily',
  'fontSize',
  'bold',
  'italic',
  'underline',
  'strike',
  'align',
  'color',
  'background',
  'letterSpacing',
  'uppercase',
  'radius',
  'fillOpacity',
  'borderColor',
  'borderWidth',
  'borderOpacity',
] as const

export function matchesPreset(style: TypeStyle, preset: TypeStyle): boolean {
  return compared.every((key) => style[key] === preset[key])
}

export function resolveStyle(style: Partial<TypeStyle> | undefined, kind: 'caption' | 'text'): TypeStyle {
  const base = kind === 'text' ? textDefaults : captionDefaults
  if (!style) return base
  const parsed = style.background ? splitColor(style.background) : null
  const fillOpacity =
    style.fillOpacity ??
    (style.background === 'transparent' ? 0 : parsed && style.background?.startsWith('rgba') ? parsed.opacity : style.background?.startsWith('#') ? 100 : base.fillOpacity)
  return {
    ...base,
    ...style,
    background: parsed?.hex ?? base.background,
    fillOpacity,
    borderColor: style.borderColor ?? base.borderColor,
    borderWidth: style.borderWidth ?? base.borderWidth,
    borderOpacity: style.borderOpacity ?? base.borderOpacity,
    x: style.x ?? base.x,
    y: style.y ?? base.y,
  }
}

export function styleToCss(style: TypeStyle): CSSProperties {
  const decoration = [style.underline ? 'underline' : '', style.strike ? 'line-through' : ''].filter(Boolean).join(' ')
  return {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    fontWeight: style.bold ? 700 : 450,
    fontStyle: style.italic ? 'italic' : 'normal',
    textDecoration: decoration || 'none',
    textAlign: style.align,
    color: style.color,
    background: paint(style.background, style.fillOpacity),
    letterSpacing: style.letterSpacing,
    textTransform: style.uppercase ? 'uppercase' : 'none',
    borderRadius: style.radius,
    borderStyle: style.borderWidth > 0 ? 'solid' : 'none',
    borderWidth: style.borderWidth,
    borderColor: paint(style.borderColor, style.borderOpacity),
  }
}

function splitColor(color: string): { hex: string; opacity: number } | null {
  if (color === 'transparent') return { hex: '#000000', opacity: 0 }
  const match = color.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/)
  if (match) {
    const hex = `#${[match[1], match[2], match[3]].map((part) => Number(part).toString(16).padStart(2, '0')).join('')}`
    return { hex, opacity: Math.round((match[4] == null ? 1 : Number(match[4])) * 100) }
  }
  if (/^#[0-9a-fA-F]{6}$/.test(color)) return { hex: color.toLowerCase(), opacity: 100 }
  return null
}

function paint(color: string, opacity: number): string {
  if (opacity <= 0) return 'transparent'
  const parsed = splitColor(color)
  const hex = parsed?.hex ?? '#000000'
  const red = Number.parseInt(hex.slice(1, 3), 16)
  const green = Number.parseInt(hex.slice(3, 5), 16)
  const blue = Number.parseInt(hex.slice(5, 7), 16)
  return `rgba(${red}, ${green}, ${blue}, ${Math.min(100, opacity) / 100})`
}
