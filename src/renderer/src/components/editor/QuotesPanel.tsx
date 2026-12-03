import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Quote } from 'lucide-react'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { SelectMenu } from '@renderer/components/SelectMenu'
import { SleekSlider } from '@renderer/components/editor/SleekSlider'
import {
  QUOTE_BACKGROUNDS,
  QUOTE_FONTS,
  QUOTE_RATIOS,
  QUOTE_SOURCES,
  QUOTE_STYLE_PROFILES,
  QUOTE_STYLES,
  QUOTE_VARIATIONS,
  defaultQuoteTypography,
  prepareQuoteText,
  quoteExportSize,
  quoteReadability,
  type QuoteBackground,
  type QuoteRatio,
  type QuoteSource,
  type QuoteStyleName,
  type QuoteTypography,
} from '@renderer/data/quote-design'
import { selectedWash } from '@renderer/data/type-style'
import { paintQuote } from '@renderer/services/quote-canvas'
import { useBrandStore, type LogoPosition } from '@renderer/stores/brand-store'
import { useEditorStore } from '@renderer/stores/editor-store'
import { cn } from '@renderer/lib/utils'

const fieldClass = 'w-full rounded-xl border border-white/10 bg-[#0c0c12] px-3 py-2 text-xs text-white outline-none'
const menuClass = 'h-10 w-full rounded-xl px-3 text-xs text-white'

interface Brief {
  source: QuoteSource
  style: QuoteStyleName
  background: QuoteBackground
  ratio: QuoteRatio
  variations: (typeof QUOTE_VARIATIONS)[number]
  text: string
  authorName: string
  authorTitle: string
  organization: string
  showAuthor: boolean
  showTitle: boolean
  showOrganization: boolean
  showPhoto: boolean
  photoUrl: string | null
  photoName: string
  includeBrand: boolean
  includeLogo: boolean
  typography: QuoteTypography
}

export function QuotesPanel(): ReactElement {
  const clipWords = useEditorStore((state) => state.clipWords)
  const quoteSeed = useEditorStore((state) => state.quoteSeed)
  const brand = useBrandStore((state) => state.brand)
  const [brief, setBrief] = useState<Brief>(() => initialBrief(clipWords, quoteSeed, brand.name))
  const [preview, setPreview] = useState<string | null>(null)
  const [results, setResults] = useState<string[]>([])
  const [active, setActive] = useState(0)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const photoRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!quoteSeed?.text.trim()) return
    setBrief((current) => ({
      ...current,
      source: quoteSeed.source,
      text: quoteSeed.text,
    }))
    useEditorStore.getState().clearQuoteSeed()
  }, [quoteSeed])

  useEffect(() => {
    let cancel = false
    const timer = window.setTimeout(() => {
      void paintQuote(toPaint(brief, brand)).then((url) => {
        if (!cancel) {
          setPreview(url)
          // Drop stale Generate results so the live preview matches the selected style/background.
          setResults([])
          setActive(0)
        }
      }).catch(() => {
        if (!cancel) setPreview(null)
      })
    }, 220)
    return () => {
      cancel = true
      window.clearTimeout(timer)
    }
  }, [brief, brand])

  function patch(next: Partial<Brief>): void {
    setBrief((current) => ({ ...current, ...next }))
    setResults([])
    setActive(0)
  }

  function patchType(next: Partial<QuoteTypography>): void {
    setBrief((current) => ({ ...current, typography: { ...current.typography, ...next } }))
  }

  function useSource(source: QuoteSource): void {
    const text = source === 'quote' ? clipWords.quote : clipWords.summary
    patch({ source, text: text.trim() || brief.text })
    if (!text.trim()) setError(source === 'quote' ? 'This cut has no quote yet. Paste one or use Summary.' : 'This cut has no summary yet. Paste text or use Quote.')
    else setError(null)
  }

  async function generate(): Promise<void> {
    const text = brief.text.trim()
    if (!text) {
      setError('Add quote or summary text first.')
      return
    }
    setError(null)
    setNotice(null)
    setBusy(true)
    try {
      const urls: string[] = []
      for (let index = 0; index < brief.variations; index += 1) {
        urls.push(await paintQuote(toPaint({ ...brief, text }, brand, index)))
      }
      setResults(urls)
      setActive(0)
      saveToGallery(urls, brief.authorName || prepareQuoteText(text, brief.style).slice(0, 28) || 'Quote')
      setNotice(`${urls.length} quote graphic${urls.length === 1 ? '' : 's'} saved to Gallery.`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The quote graphic could not be composed.')
    } finally {
      setBusy(false)
    }
  }

  function addToUploads(url: string, index: number): void {
    const name = `quote-${index + 1}.png`
    useEditorStore.getState().addMaterials([
      { id: crypto.randomUUID(), kind: 'image', name, url, durationMs: null, peaks: null, posterUrl: url },
    ])
    setNotice(`${name} is in Uploads. Place it on the picture lane.`)
  }

  const shown = results[active] ?? preview
  const size = quoteExportSize(brief.ratio, 1)
  const check = quoteReadability(brief.text)
  const profile = QUOTE_STYLE_PROFILES[brief.style]
  const type = brief.typography

  return (
    <div className="space-y-4 text-[12px] text-[#d7d7e2]">
      {shown ? (
        <div>
          <img src={shown} alt="" className={cn('w-full rounded-xl bg-black object-contain', brief.ratio === '16:9' ? 'aspect-video' : 'max-h-80')} />
          <p className="mt-1 text-[10px] text-[#8d8d9c]">{brief.style} · {brief.background} · {brief.ratio} · {size.width}×{size.height}</p>
        </div>
      ) : (
        <div className="grid aspect-[4/5] place-items-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] text-center text-[#8d8d9c]">
          <div>
            <Quote className="mx-auto size-6 opacity-60" />
            <p className="mt-2 text-xs">Quote still preview</p>
          </div>
        </div>
      )}

      <div>
        <p className="mb-2 text-[10px] uppercase tracking-[0.14em] text-[#8d8d9c]">Text source</p>
        <div className="flex gap-1">
          {QUOTE_SOURCES.map((source) => (
            <button
              key={source}
              type="button"
              className={cn('flex-1 rounded-full border border-white/10 px-2 py-1.5 capitalize', brief.source === source && selectedWash)}
              onClick={() => useSource(source)}
            >
              {source}
            </button>
          ))}
        </div>
      </div>

      <label className="block space-y-1">
        <span className="text-[10px] uppercase tracking-[0.14em] text-[#8d8d9c]">Quote text</span>
        <textarea
          value={brief.text}
          rows={4}
          className={fieldClass}
          placeholder="The line that should carry the still"
          onChange={(event) => patch({ text: event.target.value, source: brief.source })}
        />
      </label>

      <label className="block space-y-1">
        <span className="text-[10px] uppercase tracking-[0.14em] text-[#8d8d9c]">Style</span>
        <SelectMenu
          label="Quote style"
          className={menuClass}
          value={brief.style}
          options={QUOTE_STYLES.map((style) => ({ value: style, label: style }))}
          onChange={(value) => patch({
            style: value as QuoteStyleName,
            typography: { ...brief.typography, fontFamily: '', color: '', uppercase: value === 'Bold Statement' || value === 'Neon Pulse' },
          })}
        />
        <p className="mt-1 text-[10px] leading-4 text-[#8d8d9c]">{profile.helper} Palette and layout change with each style.</p>
      </label>

      <label className="block space-y-1">
        <span className="text-[10px] uppercase tracking-[0.14em] text-[#8d8d9c]">Background</span>
        <SelectMenu
          label="Background style"
          className={menuClass}
          value={brief.background}
          options={QUOTE_BACKGROUNDS.map((item) => ({ value: item, label: item }))}
          onChange={(value) => patch({ background: value as QuoteBackground })}
        />
        <p className="mt-1 text-[10px] leading-4 text-[#8d8d9c]">Wash, Orbs, Mesh, Spotlight, Grid, Solid, Diagonal, and Aurora each paint a different field behind the quote.</p>
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1">
          <span className="text-[10px] uppercase tracking-[0.14em] text-[#8d8d9c]">Ratio</span>
          <SelectMenu
            label="Quote ratio"
            className={menuClass}
            value={brief.ratio}
            options={QUOTE_RATIOS.map((ratio) => ({ value: ratio, label: ratio }))}
            onChange={(value) => patch({ ratio: value as QuoteRatio })}
          />
        </label>
        <label className="block space-y-1">
          <span className="text-[10px] uppercase tracking-[0.14em] text-[#8d8d9c]">Variations</span>
          <SelectMenu
            label="Variations"
            className={menuClass}
            value={String(brief.variations)}
            options={QUOTE_VARIATIONS.map((count) => ({ value: String(count), label: String(count) }))}
            onChange={(value) => patch({ variations: Number(value) as Brief['variations'] })}
          />
        </label>
      </div>

      <div className="space-y-2 rounded-2xl border border-white/8 p-3">
        <p className="text-[10px] uppercase tracking-[0.14em] text-[#8d8d9c]">Author</p>
        <Toggler on={brief.showAuthor} label="Author name" hint="Show the speaker or writer under the quote." onChange={(showAuthor) => patch({ showAuthor })} />
        {brief.showAuthor ? (
          <input value={brief.authorName} className={fieldClass} placeholder="Name" onChange={(event) => patch({ authorName: event.target.value })} />
        ) : null}
        <Toggler on={brief.showTitle} label="Title or position" hint="Pastor, Founder, Coach…" onChange={(showTitle) => patch({ showTitle })} />
        {brief.showTitle ? (
          <input value={brief.authorTitle} className={fieldClass} placeholder="Title or position" onChange={(event) => patch({ authorTitle: event.target.value })} />
        ) : null}
        <Toggler on={brief.showOrganization} label="Organization" hint="Church, company, or brand org line." onChange={(showOrganization) => patch({ showOrganization })} />
        {brief.showOrganization ? (
          <input value={brief.organization} className={fieldClass} placeholder="Organization" onChange={(event) => patch({ organization: event.target.value })} />
        ) : null}
        <Toggler on={brief.showPhoto} label="Author photo" hint="Circular portrait beside the byline." onChange={(showPhoto) => patch({ showPhoto })} />
        {brief.showPhoto ? (
          <div className="flex items-center gap-2">
            <button type="button" className="rounded-full border border-white/10 px-3 py-1.5 text-[11px]" onClick={() => photoRef.current?.click()}>
              {brief.photoUrl ? `Photo · ${brief.photoName || 'selected'}` : 'Choose photo'}
            </button>
            {brief.photoUrl ? (
              <button type="button" className="text-[11px] text-[#8d8d9c] hover:text-white" onClick={() => patch({ photoUrl: null, photoName: '' })}>Clear</button>
            ) : null}
            <input
              ref={photoRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (!file) return
                patch({ photoUrl: URL.createObjectURL(file), photoName: file.name })
              }}
            />
          </div>
        ) : null}
      </div>

      <div className="space-y-3 rounded-2xl border border-white/8 p-3">
        <p className="text-[10px] uppercase tracking-[0.14em] text-[#8d8d9c]">Text formatting</p>
        <label className="block space-y-1">
          <span className="text-[10px] uppercase tracking-[0.14em] text-[#8d8d9c]">Font</span>
          <SelectMenu
            label="Quote font"
            className={menuClass}
            value={QUOTE_FONTS.find((face) => face.family === type.fontFamily)?.family ?? ''}
            options={[{ value: '', label: `Style default · ${profile.font.split(',')[0]}` }, ...QUOTE_FONTS.map((face) => ({ value: face.family, label: face.label }))]}
            onChange={(fontFamily) => patchType({ fontFamily })}
          />
        </label>
        <div className="flex items-center justify-between gap-2">
          <div className="flex h-10 items-center gap-0.5 rounded-2xl border border-white/8 bg-white/[0.03] p-1">
            <FormatToggle pressed={type.bold} label="Bold" onClick={() => patchType({ bold: !type.bold })}><Bold className="size-3.5" /></FormatToggle>
            <FormatToggle pressed={type.italic} label="Italic" onClick={() => patchType({ italic: !type.italic })}><Italic className="size-3.5" /></FormatToggle>
            <FormatToggle pressed={type.align === 'left'} label="Align left" onClick={() => patchType({ align: 'left' })}><AlignLeft className="size-3.5" /></FormatToggle>
            <FormatToggle pressed={type.align === 'center'} label="Align center" onClick={() => patchType({ align: 'center' })}><AlignCenter className="size-3.5" /></FormatToggle>
            <FormatToggle pressed={type.align === 'right'} label="Align right" onClick={() => patchType({ align: 'right' })}><AlignRight className="size-3.5" /></FormatToggle>
          </div>
          <button
            type="button"
            aria-pressed={type.uppercase}
            className={cn('h-10 rounded-2xl border px-3 text-xs tracking-wide', type.uppercase ? selectedWash : 'border-white/8 text-[#c8c8d4]')}
            onClick={() => patchType({ uppercase: !type.uppercase })}
          >
            Caps
          </button>
        </div>
        <SleekSlider label="Size" min={0.7} max={1.45} step={0.05} value={type.sizeScale} onChange={(sizeScale) => patchType({ sizeScale })} />
        <SleekSlider label="Letter spacing" min={-2} max={12} step={0.5} value={type.letterSpacing} onChange={(letterSpacing) => patchType({ letterSpacing })} />
        <SleekSlider label="Line spacing" min={1} max={1.9} step={0.05} value={type.lineHeight} onChange={(lineHeight) => patchType({ lineHeight })} />
        <label className="text-[11px] tracking-wide text-[#9a9aac] uppercase">
          Text color
          <input
            type="color"
            aria-label="Text color"
            className="mt-1.5 h-10 w-full cursor-pointer p-1"
            value={/^#[0-9a-fA-F]{6}$/.test(type.color) ? type.color : '#ffffff'}
            onChange={(event) => patchType({ color: event.target.value })}
          />
        </label>
        <button type="button" className="text-[11px] text-[#8d8d9c] hover:text-white" onClick={() => patchType(defaultQuoteTypography())}>
          Reset formatting
        </button>
      </div>

      <div className="space-y-2">
        <Toggler on={brief.includeBrand} label="Show brand name" hint={brand.name || 'Set a name in Brand first.'} onChange={(includeBrand) => patch({ includeBrand })} />
        <Toggler on={brief.includeLogo} label="Show logo" hint={brand.primaryLogo || brand.secondaryLogo ? 'Uses your Brand logo.' : 'Add a logo in Brand first.'} onChange={(includeLogo) => patch({ includeLogo })} />
      </div>

      <p className={cn('text-[10px] leading-4', check.status === 'strong' ? 'text-[#b7f3c8]' : check.status === 'good' ? 'text-[#c9d2ea]' : 'text-[#ffd4c2]')}>
        {check.detail}
      </p>

      <button type="button" disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-2.5 text-sm font-medium text-white disabled:opacity-60" onClick={() => void generate()}>
        <Quote className="size-4" />
        {busy ? 'Composing…' : 'Generate quote graphics'}
      </button>

      {error ? <p className="text-xs text-[#ffc2b3]">{error}</p> : null}
      {notice ? <p className="text-xs text-[#c4b5fd]">{notice}</p> : null}

      {results.length > 0 ? (
        <div className="space-y-2 border-t border-white/8 pt-3">
          <div className="flex gap-1">
            {results.map((url, index) => (
              <button key={url} type="button" className={cn('h-12 w-12 overflow-hidden rounded-md border', index === active ? 'border-primary' : 'border-white/10')} onClick={() => setActive(index)}>
                <img src={url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={results[active]} download={`quote-${active + 1}.png`} className="rounded-full border border-white/10 px-3 py-1.5 text-[11px]">Download</a>
            <button type="button" className="rounded-full border border-white/10 px-3 py-1.5 text-[11px]" onClick={() => addToUploads(results[active] ?? '', active)}>Add to Uploads</button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function initialBrief(
  words: { quote: string; summary: string; transcript: string },
  seed: { text: string; source: QuoteSource } | null,
  brandName: string,
): Brief {
  const source = seed?.source ?? (words.quote.trim() ? 'quote' : 'summary')
  const text = seed?.text.trim() || (source === 'quote' ? words.quote : words.summary).trim()
  return {
    source,
    style: 'Soft Gradient',
    background: 'Orbs',
    ratio: '4:5',
    variations: 2,
    text,
    authorName: '',
    authorTitle: '',
    organization: '',
    showAuthor: true,
    showTitle: false,
    showOrganization: false,
    showPhoto: false,
    photoUrl: null,
    photoName: '',
    includeBrand: Boolean(brandName.trim()),
    includeLogo: true,
    typography: defaultQuoteTypography(),
  }
}

function toPaint(brief: Brief, brand: { name: string; primaryLogo: string; secondaryLogo: string; primaryColor: string; logoPosition: LogoPosition }, variation = 0) {
  return {
    style: brief.style,
    background: brief.background,
    ratio: brief.ratio,
    text: brief.text,
    authorName: brief.authorName,
    authorTitle: brief.authorTitle,
    organization: brief.organization,
    brandName: brief.includeBrand ? brand.name : '',
    logoUrl: brief.includeLogo ? (brand.primaryLogo || brand.secondaryLogo || null) : null,
    logoPosition: brand.logoPosition,
    photoUrl: brief.photoUrl,
    showAuthor: brief.showAuthor,
    showTitle: brief.showTitle,
    showOrganization: brief.showOrganization,
    showPhoto: brief.showPhoto,
    brandAccent: brand.primaryColor || '#ec6028',
    typography: brief.typography,
    variation,
  }
}

function saveToGallery(urls: string[], title: string): void {
  const clean = title.replace(/\.png$/i, '').trim() || 'Quote'
  useEditorStore.getState().addGallery(
    urls.map((url, index) => ({
      id: crypto.randomUUID(),
      kind: 'image' as const,
      name: `${clean}${urls.length > 1 ? ` ${index + 1}` : ''}.png`,
      url,
      durationMs: null,
      peaks: null,
      posterUrl: url,
    })),
  )
}

function Toggler({ on, label, hint, onChange }: { on: boolean; label: string; hint: string; onChange: (value: boolean) => void }): ReactElement {
  return (
    <button type="button" className="flex w-full items-start justify-between gap-3 rounded-xl border border-white/8 px-3 py-2 text-left" onClick={() => onChange(!on)}>
      <span>
        <span className="block text-xs text-white">{label}</span>
        <span className="mt-0.5 block text-[10px] leading-4 text-[#8d8d9c]">{hint}</span>
      </span>
      <span className={cn('mt-0.5 h-5 w-9 rounded-full border border-white/10 p-0.5 transition', on && 'border-primary/40 bg-primary/30')}>
        <span className={cn('block h-3.5 w-3.5 rounded-full bg-white/70 transition', on && 'translate-x-4 bg-white')} />
      </span>
    </button>
  )
}

function FormatToggle({ pressed, label, onClick, children }: { pressed: boolean; label: string; onClick: () => void; children: ReactElement }): ReactElement {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cn('grid size-8 place-items-center rounded-xl transition', pressed ? 'bg-primary text-white' : 'text-[#d0d0dc] hover:bg-white/8')}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
