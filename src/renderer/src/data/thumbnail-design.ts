export const THUMBNAIL_STYLES = [
  'Bold Viral',
  'Face Reaction',
  'Clean Premium',
  'Business Authority',
  'Educational Explainer',
  'Dramatic Story',
  'Luxury / Cinematic',
  'Product Focus',
  'Comparison / Before-After',
] as const

export const THUMBNAIL_EMOTIONS = ['Curious', 'Excited', 'Surprised', 'Inspired'] as const
export const THUMBNAIL_RATIOS = ['16:9', '9:16'] as const
export const THUMBNAIL_MODELS = ['auto', 'pro', 'standard'] as const
export const THUMBNAIL_VARIATIONS = [1, 2, 4] as const
export const THUMBNAIL_MATCH_MODES = ['layout', 'style', 'both'] as const

export type ThumbnailStyleName = (typeof THUMBNAIL_STYLES)[number]
export type ThumbnailEmotion = (typeof THUMBNAIL_EMOTIONS)[number]
export type ThumbnailRatio = (typeof THUMBNAIL_RATIOS)[number]
export type ThumbnailModel = (typeof THUMBNAIL_MODELS)[number]
export type ThumbnailMatchMode = (typeof THUMBNAIL_MATCH_MODES)[number]
export type ThumbnailStart = 'idea' | 'image'

export interface StyleProfile {
  designIntent: string
  textTreatment: string
  compositionBias: string
  finishing: string
  helper: string
  font: string
  from: string
  to: string
  accent: string
}

export const STYLE_PROFILES: Record<ThumbnailStyleName, StyleProfile> = {
  'Bold Viral': {
    designIntent: 'High CTR, oversized type, exaggerated contrast',
    textTreatment: 'heavy display / high contrast / loud emphasis',
    compositionBias: 'big headline + strong focal subject',
    finishing: 'glow, punch, energetic framing',
    helper: 'Heavy display type, high contrast, strong thumbnail punch.',
    font: 'Impact, "Arial Black", sans-serif',
    from: '#1a0b12',
    to: '#7a1d12',
    accent: '#ff4d2e',
  },
  'Face Reaction': {
    designIntent: 'Emotion-first clickability',
    textTreatment: 'punchy text with strong facial support',
    compositionBias: 'face-led composition with tight crop',
    finishing: 'expression focus and bold hierarchy',
    helper: 'Expression-led layout with punchy type and strong facial focus.',
    font: '"Arial Black", Impact, sans-serif',
    from: '#140818',
    to: '#5a1848',
    accent: '#ffb020',
  },
  'Clean Premium': {
    designIntent: 'Elegant, modern, high-trust',
    textTreatment: 'clean typography and calm hierarchy',
    compositionBias: 'spacious layout with premium balance',
    finishing: 'minimal graphic noise and polished spacing',
    helper: 'Restrained typography, clean spacing and minimal graphic noise.',
    font: 'Inter, Arial, sans-serif',
    from: '#10141c',
    to: '#2a3344',
    accent: '#f4f4f8',
  },
  'Business Authority': {
    designIntent: 'Credible, expert, executive',
    textTreatment: 'editorial authority typography',
    compositionBias: 'professional subject and structured layout',
    finishing: 'serious tone and clean contrast',
    helper: 'Confident editorial typography with a credible professional tone.',
    font: 'Georgia, "Times New Roman", serif',
    from: '#0c1218',
    to: '#1c3148',
    accent: '#d7e4f2',
  },
  'Educational Explainer': {
    designIntent: 'Fast comprehension',
    textTreatment: 'clarity-first text grouping',
    compositionBias: 'explanatory layout with readable blocks',
    finishing: 'clear hierarchy and low confusion',
    helper: 'Clarity-first typography designed for immediate comprehension.',
    font: 'Inter, Arial, sans-serif',
    from: '#0d1a16',
    to: '#16382c',
    accent: '#b7f3c8',
  },
  'Dramatic Story': {
    designIntent: 'Narrative tension and intrigue',
    textTreatment: 'cinematic display text',
    compositionBias: 'story scene + emotional focal point',
    finishing: 'dramatic lighting and strong mood',
    helper: 'Story-led typography with emotional, cinematic contrast.',
    font: '"Trebuchet MS", Arial, sans-serif',
    from: '#07070d',
    to: '#2a1230',
    accent: '#f2d2a2',
  },
  'Luxury / Cinematic': {
    designIntent: 'Refined, aspirational, filmic',
    textTreatment: 'elegant display typography',
    compositionBias: 'cinematic framing and atmospheric balance',
    finishing: 'subtle richness, prestige and polish',
    helper: 'Refined display typography with elegant spacing and atmosphere.',
    font: 'Georgia, "Times New Roman", serif',
    from: '#0a0a0c',
    to: '#3a2a18',
    accent: '#f0d7a4',
  },
  'Product Focus': {
    designIntent: 'Product-first selling thumbnail',
    textTreatment: 'supportive, bold utility text',
    compositionBias: 'hero product with secondary message',
    finishing: 'feature emphasis and clean spotlighting',
    helper: 'Strong product-first hierarchy with bold supporting text.',
    font: '"Arial Black", Arial, sans-serif',
    from: '#101018',
    to: '#243048',
    accent: '#ffffff',
  },
  'Comparison / Before-After': {
    designIntent: 'Instant contrast and transformation',
    textTreatment: 'split hierarchy / contrast cues',
    compositionBias: 'before-vs-after or compare format',
    finishing: 'clear division and visual difference',
    helper: 'High-contrast split hierarchy designed for instant comparison.',
    font: 'Impact, "Arial Black", sans-serif',
    from: '#12141a',
    to: '#3a2418',
    accent: '#ffd36a',
  },
}

export const MODEL_HELP: Record<ThumbnailModel, string> = {
  auto: 'Auto exports the larger file when a photo or reference is attached, and the standard file otherwise.',
  pro: 'Pro exports the larger file: 1920 wide for 16:9, 1080 wide for 9:16.',
  standard: 'Standard exports 1280 wide for 16:9 and 720 wide for 9:16.',
}

export const MATCH_HELP: Record<ThumbnailMatchMode, string> = {
  layout: 'Match Layout uses the reference for composition, placement, framing and text arrangement, and keeps this thumbnail’s own colour treatment.',
  style: 'Match Style uses the reference for colour and visual tone, and keeps this thumbnail’s own composition.',
  both: 'Match Both uses the reference for composition and visual styling, and still builds an original thumbnail for this topic.',
}

const TYPOGRAPHY: Record<ThumbnailStyleName, string> = {
  'Bold Viral': 'Viral Heavy',
  'Face Reaction': 'Reaction Heavy',
  'Clean Premium': 'Premium Clean',
  'Business Authority': 'Authority Editorial',
  'Educational Explainer': 'Educational Clear',
  'Dramatic Story': 'Dramatic Display',
  'Luxury / Cinematic': 'Cinematic Refined',
  'Product Focus': 'Product Bold',
  'Comparison / Before-After': 'Comparison Heavy',
}

export function typographyStatus(style: ThumbnailStyleName): string {
  return `Typography: Auto · ${TYPOGRAPHY[style]}. Style fonts are used for the composed thumbnail.`
}

/** Same headline shapes as the DaiStudio thumbnail designer prototype. */
export function suggestHeadlines(topic: string): string[] {
  const cleaned = topic.replace(/[.?!]+$/, '').trim()
  const lower = cleaned.toLowerCase()
  let noun = 'THIS'
  if (lower.includes('ai')) noun = 'AI'
  else if (lower.includes('money')) noun = 'MONEY'
  else if (lower.includes('business')) noun = 'BUSINESS'
  const number = cleaned.match(/\b\d+\b/)?.[0]
  return [
    number ? `${number} ${noun} MISTAKES` : `${noun} MISTAKES TO AVOID`,
    lower.includes('cost') || lower.includes('money') ? 'STOP WASTING MONEY' : 'STOP DOING THIS',
    lower.includes('2026') ? `${noun} IN 2026` : `THE TRUTH ABOUT ${noun}`,
  ]
}

export function youtubeVideoId(raw: string): string | null {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return null
  }
  const host = url.hostname.replace(/^www\./, '')
  if (host === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0] ?? ''
    return /^[\w-]{6,}$/.test(id) ? id : null
  }
  if (host !== 'youtube.com' && host !== 'm.youtube.com' && host !== 'music.youtube.com' && host !== 'youtube-nocookie.com') return null
  const fromQuery = url.searchParams.get('v')
  if (fromQuery && /^[\w-]{6,}$/.test(fromQuery)) return fromQuery
  const match = url.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{6,})/)
  return match?.[1] ?? null
}

export function youtubeThumbnailUrl(raw: string): string | null {
  const id = youtubeVideoId(raw)
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null
}

export function exportSize(model: ThumbnailModel, ratio: ThumbnailRatio, hasPhoto: boolean, scale = 1): { width: number; height: number } {
  const pro = model === 'pro' || (model === 'auto' && hasPhoto)
  const width = ratio === '9:16' ? (pro ? 1080 : 720) : pro ? 1920 : 1280
  const height = ratio === '9:16' ? Math.round((width * 16) / 9) : Math.round((width * 9) / 16)
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

export interface SquintResult {
  status: 'strong' | 'good' | 'needs_improvement'
  summary: string
}

export function squintCheck(headline: string, includeText: boolean): SquintResult {
  if (!includeText || !headline.trim()) {
    return { status: 'strong', summary: 'No headline to lose at feed size. The picture stays the focal point.' }
  }
  const words = headline.trim().split(/\s+/).length
  const length = headline.trim().length
  if (words <= 5 && length <= 28) {
    return { status: 'strong', summary: 'The headline stays short enough to read at about 150 pixels wide.' }
  }
  if (words <= 8 && length <= 42) {
    return { status: 'good', summary: 'The headline still fits a small feed card, with less room to spare.' }
  }
  return { status: 'needs_improvement', summary: 'The headline is long for a 150 pixel card. A shorter line is composed instead.' }
}
