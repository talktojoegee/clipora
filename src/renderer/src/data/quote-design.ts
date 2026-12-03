export const QUOTE_STYLES = [
  'Editorial Serif',
  'Soft Gradient',
  'Bold Statement',
  'Minimal Card',
  'Warm Paper',
  'Night Glass',
  'Ocean Mist',
  'Sunrise Wash',
  'Forest Quiet',
  'Ink Sketch',
  'Neon Pulse',
  'Sandstone',
] as const

export const QUOTE_BACKGROUNDS = [
  'Wash',
  'Orbs',
  'Mesh',
  'Spotlight',
  'Grid',
  'Solid',
  'Diagonal',
  'Aurora',
] as const

export const QUOTE_RATIOS = ['1:1', '4:5', '9:16', '16:9'] as const
export const QUOTE_VARIATIONS = [1, 2, 4] as const
export const QUOTE_SOURCES = ['quote', 'summary'] as const
export const QUOTE_FONTS = [
  { id: 'inter', label: 'Inter', family: 'Inter, Arial, sans-serif' },
  { id: 'georgia', label: 'Georgia', family: 'Georgia, "Times New Roman", serif' },
  { id: 'impact', label: 'Impact', family: 'Impact, "Arial Black", sans-serif' },
  { id: 'trebuchet', label: 'Trebuchet', family: '"Trebuchet MS", Arial, sans-serif' },
  { id: 'palatino', label: 'Palatino', family: 'Palatino, "Palatino Linotype", serif' },
  { id: 'courier', label: 'Courier', family: '"Courier New", Courier, monospace' },
] as const

export type QuoteStyleName = (typeof QUOTE_STYLES)[number]
export type QuoteBackground = (typeof QUOTE_BACKGROUNDS)[number]
export type QuoteRatio = (typeof QUOTE_RATIOS)[number]
export type QuoteSource = (typeof QUOTE_SOURCES)[number]
export type QuoteAlign = 'left' | 'center' | 'right'

export interface QuoteTypography {
  fontFamily: string
  sizeScale: number
  bold: boolean
  italic: boolean
  align: QuoteAlign
  letterSpacing: number
  lineHeight: number
  uppercase: boolean
  color: string
}

export interface QuoteStyleProfile {
  helper: string
  font: string
  markFont: string
  from: string
  to: string
  accent: string
  ink: string
  muted: string
  card: string | null
}

export const QUOTE_STYLE_PROFILES: Record<QuoteStyleName, QuoteStyleProfile> = {
  'Editorial Serif': {
    helper: 'Magazine-style type with calm spacing and a classic quote mark.',
    font: 'Georgia, "Times New Roman", serif',
    markFont: 'Georgia, serif',
    from: '#121018',
    to: '#2a2038',
    accent: '#f0c9a0',
    ink: '#f7f1ea',
    muted: 'rgba(247,241,234,0.72)',
    card: null,
  },
  'Soft Gradient': {
    helper: 'Lilac-to-plum wash with coral marks — open flush layout for longer lines.',
    font: 'Inter, Arial, sans-serif',
    markFont: 'Georgia, serif',
    from: '#1a1424',
    to: '#3a2850',
    accent: '#ff8f6b',
    ink: '#ffffff',
    muted: 'rgba(255,255,255,0.74)',
    card: 'rgba(255,255,255,0.06)',
  },
  'Bold Statement': {
    helper: 'Short punchy lines with heavy weight and high contrast.',
    font: 'Impact, "Arial Black", sans-serif',
    markFont: 'Impact, sans-serif',
    from: '#140c0a',
    to: '#5a1c12',
    accent: '#ff6a3d',
    ink: '#ffffff',
    muted: 'rgba(255,255,255,0.78)',
    card: null,
  },
  'Minimal Card': {
    helper: 'Light card on a cool slate field — good for Instagram and carousels.',
    font: 'Inter, Arial, sans-serif',
    markFont: 'Georgia, serif',
    from: '#0e1218',
    to: '#1a2230',
    accent: '#3d7cff',
    ink: '#10141c',
    muted: 'rgba(16,20,28,0.62)',
    card: '#f4f6fb',
  },
  'Warm Paper': {
    helper: 'Paper-like surface with warm ink for thoughtful quotes.',
    font: 'Georgia, "Times New Roman", serif',
    markFont: 'Georgia, serif',
    from: '#2a2118',
    to: '#4a3828',
    accent: '#c47a3a',
    ink: '#2a2118',
    muted: 'rgba(42,33,24,0.68)',
    card: '#f3e6d4',
  },
  'Night Glass': {
    helper: 'Glass panel over a deep night wash for premium social stills.',
    font: 'Inter, Arial, sans-serif',
    markFont: 'Georgia, serif',
    from: '#070b14',
    to: '#152038',
    accent: '#8eb6ff',
    ink: '#f4f6fb',
    muted: 'rgba(244,246,251,0.7)',
    card: 'rgba(255,255,255,0.08)',
  },
  'Ocean Mist': {
    helper: 'Cool teal depth with soft mist and readable body type.',
    font: 'Inter, Arial, sans-serif',
    markFont: 'Georgia, serif',
    from: '#071820',
    to: '#134858',
    accent: '#7ee0d2',
    ink: '#eefcff',
    muted: 'rgba(238,252,255,0.72)',
    card: 'rgba(255,255,255,0.07)',
  },
  'Sunrise Wash': {
    helper: 'Warm sunrise gradient for hopeful, soft social quotes.',
    font: 'Georgia, "Times New Roman", serif',
    markFont: 'Georgia, serif',
    from: '#2a1420',
    to: '#8a4030',
    accent: '#ffb07a',
    ink: '#fff6ef',
    muted: 'rgba(255,246,239,0.74)',
    card: null,
  },
  'Forest Quiet': {
    helper: 'Deep green calm with grounded serif type.',
    font: 'Palatino, "Palatino Linotype", serif',
    markFont: 'Georgia, serif',
    from: '#0c1812',
    to: '#1f3d2c',
    accent: '#b7f3c8',
    ink: '#eef8f0',
    muted: 'rgba(238,248,240,0.7)',
    card: 'rgba(255,255,255,0.05)',
  },
  'Ink Sketch': {
    helper: 'Near-black field with chalk-white type for stark quotes.',
    font: '"Courier New", Courier, monospace',
    markFont: 'Georgia, serif',
    from: '#0a0a0c',
    to: '#222228',
    accent: '#f4f4f8',
    ink: '#f4f4f8',
    muted: 'rgba(244,244,248,0.68)',
    card: null,
  },
  'Neon Pulse': {
    helper: 'Electric contrast with neon accent for short hooks.',
    font: 'Impact, "Arial Black", sans-serif',
    markFont: 'Impact, sans-serif',
    from: '#100818',
    to: '#3a1050',
    accent: '#ff4fd8',
    ink: '#ffffff',
    muted: 'rgba(255,255,255,0.76)',
    card: 'rgba(255,255,255,0.05)',
  },
  Sandstone: {
    helper: 'Desert stone tones with soft editorial contrast.',
    font: 'Georgia, "Times New Roman", serif',
    markFont: 'Georgia, serif',
    from: '#2c2418',
    to: '#6a5438',
    accent: '#e8c48a',
    ink: '#2a2118',
    muted: 'rgba(42,33,24,0.7)',
    card: '#efe2cf',
  },
}

export const defaultQuoteTypography = (): QuoteTypography => ({
  fontFamily: '',
  sizeScale: 1,
  bold: true,
  italic: false,
  align: 'left',
  letterSpacing: 0,
  lineHeight: 1.28,
  uppercase: false,
  color: '',
})

export function quoteExportSize(ratio: QuoteRatio, scale = 1): { width: number; height: number } {
  const width = ratio === '16:9' ? 1920 : 1080
  const height = ratio === '1:1' ? 1080 : ratio === '4:5' ? 1350 : ratio === '9:16' ? 1920 : 1080
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

export function prepareQuoteText(raw: string, style: QuoteStyleName): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim()
  if (!cleaned) return ''
  if (style === 'Bold Statement' || style === 'Neon Pulse') {
    const words = cleaned.split(' ')
    return words.slice(0, 18).join(' ')
  }
  if (cleaned.length > 420) return `${cleaned.slice(0, 417).trim()}…`
  return cleaned
}

export function quoteReadability(text: string): { status: 'strong' | 'good' | 'long'; detail: string } {
  const words = text.trim().split(/\s+/).filter(Boolean).length
  if (words === 0) return { status: 'long', detail: 'Add quote or summary text first.' }
  if (words <= 18) return { status: 'strong', detail: 'Short enough to read at a glance.' }
  if (words <= 40) return { status: 'good', detail: 'Readable on a still. Keep the layout open.' }
  return { status: 'long', detail: 'Long for a still — consider trimming or using Summary.' }
}
