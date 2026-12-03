import { create } from 'zustand'

export const LOGO_POSITIONS = [
  'top-left',
  'top-center',
  'top-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
] as const

export type LogoPosition = (typeof LOGO_POSITIONS)[number]

export const LOGO_POSITION_LABELS: Record<LogoPosition, string> = {
  'top-left': 'Top left',
  'top-center': 'Top center',
  'top-right': 'Top right',
  'bottom-left': 'Bottom left',
  'bottom-center': 'Bottom center',
  'bottom-right': 'Bottom right',
}

export interface BrandKit {
  name: string
  primaryLogo: string
  secondaryLogo: string
  autoEmbed: boolean
  logoPosition: LogoPosition
  primaryColor: string
}

const brandKey = 'clipora-brand'

export const defaultBrand: BrandKit = {
  name: '',
  primaryLogo: '',
  secondaryLogo: '',
  autoEmbed: true,
  logoPosition: 'top-right',
  primaryColor: '#ec6028',
}

export function isLogoPosition(value: unknown): value is LogoPosition {
  return typeof value === 'string' && (LOGO_POSITIONS as readonly string[]).includes(value)
}

/** Place a logo box inside a frame given padding and logo size. */
export function logoBox(
  position: LogoPosition,
  frameW: number,
  frameH: number,
  side: number,
  pad: number,
): { x: number; y: number } {
  const x =
    position.endsWith('left') ? pad
    : position.endsWith('right') ? frameW - pad - side
    : (frameW - side) / 2
  const y = position.startsWith('top') ? pad : frameH - pad - side
  return { x, y }
}

function readBrand(): BrandKit {
  if (typeof localStorage === 'undefined') return defaultBrand
  try {
    const parsed = JSON.parse(localStorage.getItem(brandKey) ?? '') as Partial<BrandKit>
    return {
      name: typeof parsed.name === 'string' ? parsed.name.slice(0, 80) : '',
      primaryLogo: typeof parsed.primaryLogo === 'string' ? parsed.primaryLogo : '',
      secondaryLogo: typeof parsed.secondaryLogo === 'string' ? parsed.secondaryLogo : '',
      autoEmbed: typeof parsed.autoEmbed === 'boolean' ? parsed.autoEmbed : true,
      logoPosition: isLogoPosition(parsed.logoPosition) ? parsed.logoPosition : defaultBrand.logoPosition,
      primaryColor: typeof parsed.primaryColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.primaryColor) ? parsed.primaryColor : defaultBrand.primaryColor,
    }
  } catch {
    return defaultBrand
  }
}

function writeBrand(brand: BrandKit): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(brandKey, JSON.stringify(brand))
  } catch {
    // A large logo can miss the saved copy. It still shows for this session.
  }
}

interface BrandState {
  brand: BrandKit
  setBrand: (patch: Partial<BrandKit>) => void
}

export const useBrandStore = create<BrandState>((set) => ({
  brand: readBrand(),
  setBrand: (patch) =>
    set((state) => {
      const brand = { ...state.brand, ...patch }
      writeBrand(brand)
      return { brand }
    }),
}))
