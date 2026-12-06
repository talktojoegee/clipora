import { useEffect, useRef, useState, type ReactElement } from 'react'
import { SelectMenu } from '@renderer/components/SelectMenu'
import {
  MATCH_HELP,
  MODEL_HELP,
  STYLE_PROFILES,
  THUMBNAIL_EMOTIONS,
  THUMBNAIL_MATCH_MODES,
  THUMBNAIL_RATIOS,
  THUMBNAIL_STYLES,
  THUMBNAIL_VARIATIONS,
  exportSize,
  squintCheck,
  suggestHeadlines,
  typographyStatus,
  youtubeThumbnailUrl,
  type SquintResult,
  type ThumbnailEmotion,
  type ThumbnailMatchMode,
  type ThumbnailModel,
  type ThumbnailRatio,
  type ThumbnailStart,
  type ThumbnailStyleName,
} from '@renderer/data/thumbnail-design'
import { selectedWash } from '@renderer/data/type-style'
import { paintThumbnail, type ThumbnailPaint } from '@renderer/services/thumbnail-canvas'
import { AccountError } from '@renderer/services/account-api'
import { generateThumbnails, prepareReferenceImages, thumbnailPrompt } from '@renderer/services/thumbnails-api'
import { useAccountStore } from '@renderer/stores/account-store'
import { useBrandStore } from '@renderer/stores/brand-store'
import { useEditorStore } from '@renderer/stores/editor-store'
import { cn } from '@renderer/lib/utils'

const fieldClass = 'w-full rounded-xl border border-white/10 bg-[#0c0c12] px-3 py-2 text-xs text-white outline-none'
const menuClass = 'h-10 w-full rounded-xl px-3 text-xs text-white'

const stages = [
  ['planning', 'Understanding your thumbnail'],
  ['generating', 'Designing the thumbnail'],
  ['reviewing', 'Checking readability and composition'],
  ['refining', 'Refining the headline so it still reads small'],
  ['ready', 'Thumbnail ready'],
] as const

type Stage = (typeof stages)[number][0]
type AssetKey = 'personUrl' | 'productUrl' | 'objectUrl' | 'logoUrl'

interface Brief {
  start: ThumbnailStart
  model: ThumbnailModel
  topic: string
  imageTopic: string
  style: ThumbnailStyleName
  emotion: ThumbnailEmotion
  ratio: ThumbnailRatio
  variations: (typeof THUMBNAIL_VARIATIONS)[number]
  includeText: boolean
  headlines: string[]
  headline: string
  custom: boolean
  showCreator: boolean
  creatorName: string
  creatorPrefix: 'by' | 'with' | ''
  creatorRole: string
  showSubheadline: boolean
  subheadline: string
  showBadge: boolean
  badge: string
  mainUrl: string | null
  mainName: string
  referenceUrl: string | null
  referenceTitle: string
  matchMode: ThumbnailMatchMode
  personUrl: string | null
  productUrl: string | null
  objectUrl: string | null
  logoUrl: string | null
}

const initialBrief: Brief = {
  start: 'idea',
  model: 'auto',
  topic: '',
  imageTopic: '',
  style: 'Bold Viral',
  emotion: 'Surprised',
  ratio: '16:9',
  variations: 2,
  includeText: true,
  headlines: [],
  headline: '',
  custom: false,
  showCreator: false,
  creatorName: '',
  creatorPrefix: 'by',
  creatorRole: '',
  showSubheadline: false,
  subheadline: '',
  showBadge: false,
  badge: '',
  mainUrl: null,
  mainName: '',
  referenceUrl: null,
  referenceTitle: '',
  matchMode: 'both',
  personUrl: null,
  productUrl: null,
  objectUrl: null,
  logoUrl: null,
}

export function ThumbnailPanel(): ReactElement {
  const logoPosition = useBrandStore((state) => state.brand.logoPosition)
  const [brief, setBrief] = useState<Brief>(initialBrief)
  const [preview, setPreview] = useState<string | null>(null)
  const [results, setResults] = useState<string[]>([])
  const [active, setActive] = useState(0)
  const [stage, setStage] = useState<Stage | null>(null)
  const [squint, setSquint] = useState<SquintResult | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [surface, setSurface] = useState<'original' | 'mobile' | 'desktop'>('original')
  const [referenceOpen, setReferenceOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [history, setHistory] = useState<string[]>([])
  const [youtubeLink, setYoutubeLink] = useState('')
  const [referenceSource, setReferenceSource] = useState<'upload' | 'youtube'>('upload')
  const fileRef = useRef<HTMLInputElement>(null)
  const assetRef = useRef<HTMLInputElement>(null)
  const assetKey = useRef<AssetKey>('personUrl')
  const referenceRef = useRef<HTMLInputElement>(null)

  const topic = (brief.start === 'image' ? brief.imageTopic : brief.topic).trim()
  const byline = brief.showCreator
    ? [brief.creatorPrefix, brief.creatorName.trim()].filter(Boolean).join(' ') + (brief.creatorRole.trim() ? ` · ${brief.creatorRole.trim()}` : '')
    : ''

  useEffect(() => {
    let cancel = false
    const timer = window.setTimeout(() => {
      void paintThumbnail(toPaint(brief, byline, 0)).then((url) => {
        if (!cancel) setPreview(url)
      })
    }, 250)
    return () => {
      cancel = true
      window.clearTimeout(timer)
    }
  }, [brief, byline, logoPosition])

  function patch(next: Partial<Brief>): void {
    setBrief((current) => ({ ...current, ...next }))
  }

  async function suggest(): Promise<void> {
    const source = brief.topic.trim() || brief.imageTopic.trim()
    if (!source) {
      setError('Describe the video first.')
      return
    }
    setError(null)
    const headlines = suggestHeadlines(source)
    patch({ topic: brief.start === 'idea' ? source : brief.topic, headlines, headline: headlines[0] ?? '', custom: false })
  }

  function rememberFile(file: File, apply: (url: string, name: string) => void): void {
    apply(URL.createObjectURL(file), file.name)
  }

  async function generate(seed = 0, note = 'Generated with PoYo from this brief.'): Promise<void> {
    const source = topic
    if (!source && !brief.mainUrl && !brief.personUrl) {
      setError('Add a topic or a picture first.')
      return
    }
    const token = useAccountStore.getState().token
    if (!token) {
      setError('Sign in on Profile. Thumbnail generation uses the PoYo key on your account server.')
      return
    }
    setError(null)
    setNotice(null)
    setStage('planning')
    const headline = brief.includeText ? brief.headline.trim() || suggestHeadlines(source || 'this')[0] || '' : ''
    const style = STYLE_PROFILES[brief.style]
    const subjectRoles = [
      brief.mainUrl ? 'main subject' : '',
      brief.personUrl ? 'person' : '',
      brief.productUrl ? 'product' : '',
      brief.objectUrl ? 'object' : '',
    ].filter(Boolean)
    const images = await prepareReferenceImages([
      brief.mainUrl,
      brief.personUrl,
      brief.productUrl,
      brief.objectUrl,
      brief.referenceUrl,
    ])
    if ((brief.mainUrl || brief.personUrl) && images.length === 0) {
      setStage(null)
      setError('The uploaded photo could not be prepared. Try another image.')
      return
    }
    const prompt = thumbnailPrompt({
      topic: source || brief.mainName || 'video thumbnail',
      style: brief.style,
      emotion: brief.emotion,
      designIntent: style.designIntent,
      compositionBias: style.compositionBias,
      finishing: style.finishing,
      hasSubject: Boolean(brief.mainUrl || brief.personUrl || brief.productUrl || brief.objectUrl),
      hasReference: Boolean(brief.referenceUrl),
      subjectRoles,
    })
    setStage('generating')
    try {
      const result = await generateThumbnails({
        prompt,
        size: brief.ratio,
        count: brief.variations,
        model: brief.model,
        images,
      })
      setStage('reviewing')
      let finalHeadline = headline
      let check = squintCheck(finalHeadline, brief.includeText)
      if (check.status === 'needs_improvement' && brief.includeText) {
        setStage('refining')
        finalHeadline = finalHeadline.split(/\s+/).slice(0, 4).join(' ')
        patch({ headline: finalHeadline })
        check = squintCheck(finalHeadline, true)
      }
      const bases = result.urls.length > 0 ? result.urls : [await paintThumbnail(toPaint({ ...brief, headline: finalHeadline }, byline, seed))]
      const urls = brief.includeText
        ? await Promise.all(bases.map((base, index) => paintThumbnail(toPaint({ ...brief, headline: finalHeadline, mainUrl: base, personUrl: null, productUrl: null, objectUrl: null, referenceUrl: null }, byline, seed + index))))
        : bases
      setResults(urls)
      setActive(0)
      setSquint(check)
      setSurface('original')
      setStage('ready')
      setNotice(result.note || note)
      saveToGallery(urls, finalHeadline || source || 'Thumbnail')
    } catch (cause) {
      setStage(null)
      if (cause instanceof AccountError && cause.status === 401) {
        setError('Sign in on Profile. Thumbnail generation uses the PoYo key on your account server.')
      } else {
        setError(cause instanceof Error ? cause.message : 'Thumbnails could not be generated.')
      }
    }
  }

  function addToUploads(url: string, index: number): void {
    const name = `${topic || 'thumbnail'}-${index + 1}.png`
    useEditorStore.getState().addMaterials([
      { id: crypto.randomUUID(), kind: 'image', name, url, durationMs: null, peaks: null, posterUrl: url },
    ])
    setNotice(`${name} is in Uploads. Place it on the picture lane.`)
  }

  const shown = results[active] ?? preview
  const size = exportSize(brief.model, brief.ratio, Boolean(brief.mainUrl || brief.referenceUrl), 1)
  const materials = useEditorStore((state) => state.materials)
  const images = materials.filter((item) => item.kind === 'image')

  return (
    <div className="space-y-4 text-[12px] text-[#d7d7e2]">
      {stage && stage !== 'ready' ? <Progress stage={stage} /> : null}
      {shown ? (
        <div>
          <img src={shown} alt="" className={cn('w-full rounded-xl bg-black object-cover', brief.ratio === '9:16' ? 'max-h-80 object-contain' : 'aspect-video')} />
          <p className="mt-1 text-[10px] text-[#8d8d9c]">
            {brief.start === 'idea' ? 'Create from idea' : 'Start with image'} · {brief.style} · {brief.emotion} · {brief.ratio} · {size.width}×{size.height}
          </p>
        </div>
      ) : null}

      <Field label="Model">
        <SelectMenu
          label="Thumbnail model"
          className={menuClass}
          value={brief.model}
          options={[
            { value: 'auto', label: 'Auto — Recommended' },
            { value: 'pro', label: 'Image Pro' },
            { value: 'standard', label: 'Image Standard' },
          ]}
          onChange={(value) => patch({ model: value as ThumbnailModel })}
        />
        <p className="mt-1 text-[10px] leading-4 text-[#8d8d9c]">{MODEL_HELP[brief.model]}</p>
      </Field>

      <Field label="Starting point">
        <div className="grid grid-cols-2 gap-1.5">
          <Choice pressed={brief.start === 'idea'} onClick={() => patch({ start: 'idea' })}>Create from my idea</Choice>
          <Choice pressed={brief.start === 'image'} onClick={() => patch({ start: 'image' })}>Start with an image</Choice>
        </div>
      </Field>

      {brief.start === 'idea' ? (
        <Field label="What is the video about?">
          <textarea value={brief.topic} placeholder="e.g. 3 AI mistakes that are costing small businesses money in 2026" className={fieldClass} onChange={(event) => patch({ topic: event.target.value })} />
          <button type="button" className="mt-2 w-full rounded-xl bg-primary py-2 text-sm font-medium text-white" onClick={() => void suggest()}>Suggest headlines</button>
        </Field>
      ) : (
        <Field label="What should the uploaded image communicate?">
          <textarea value={brief.imageTopic} placeholder="Describe what this thumbnail should communicate" className={fieldClass} onChange={(event) => patch({ imageTopic: event.target.value })} />
          <div className="mt-2 flex gap-2">
            <button type="button" className="flex-1 rounded-xl bg-primary py-2 text-sm font-medium text-white" onClick={() => fileRef.current?.click()}>Upload image</button>
            <button type="button" className="flex-1 rounded-xl border border-white/10 py-2" onClick={() => { if (!useTimelinePicture(patch)) setError('Put a picture on the timeline first.') }}>Use timeline</button>
          </div>
          {brief.mainName ? <p className="mt-1 text-[10px] text-[#c4b5fd]">{brief.mainName}</p> : null}
          {images.length > 0 ? (
            <div className="mt-2 flex gap-1.5 overflow-auto">
              {images.map((item) => (
                <button key={item.id} type="button" className="h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10" onClick={() => patch({ mainUrl: item.url, mainName: item.name })}>
                  <img src={item.posterUrl ?? item.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}
        </Field>
      )}

      <Field label="Output style">
        <SelectMenu label="Output style" className={menuClass} value={brief.style} options={[...THUMBNAIL_STYLES]} onChange={(value) => patch({ style: value as ThumbnailStyleName })} />
        <p className="mt-1 text-[10px] leading-4 text-[#8d8d9c]">{STYLE_PROFILES[brief.style].helper}</p>
      </Field>

      <Field label="Emotion">
        <div className="flex flex-wrap gap-1.5">
          {THUMBNAIL_EMOTIONS.map((emotion) => (
            <Choice key={emotion} pressed={brief.emotion === emotion} onClick={() => patch({ emotion })}>{emotion}</Choice>
          ))}
        </div>
      </Field>

      <Field label="Aspect ratio">
        <div className="grid grid-cols-2 gap-1.5">
          {THUMBNAIL_RATIOS.map((ratio) => (
            <Choice key={ratio} pressed={brief.ratio === ratio} onClick={() => patch({ ratio })}>{ratio}</Choice>
          ))}
        </div>
      </Field>

      <Toggler on={brief.includeText} label="Include text" hint="Headline, badge, and byline are typeset in Clipora after the image is generated — so the wording stays sharp." onChange={(includeText) => patch({ includeText })} />

      {brief.includeText ? (
        <>
          <Field label="Suggested headline">
            <div className="space-y-1.5">
              {(brief.headlines.length ? brief.headlines : ['THIS CHANGES EVERYTHING', 'STOP STRUGGLING', 'THE ONE SECRET']).map((line) => (
                <button key={line} type="button" className={cn('w-full rounded-lg border border-white/10 px-2 py-2 text-left', brief.headline === line && selectedWash)} onClick={() => patch({ headline: line, custom: false })}>{line}</button>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button type="button" className="rounded-lg border border-white/10 py-2" onClick={() => refine(brief, patch, setError)}>Refine headline</button>
              <button type="button" className="rounded-lg border border-white/10 py-2" onClick={() => patch({ custom: !brief.custom })}>Write my own</button>
            </div>
            {brief.custom ? (
              <input className={`${fieldClass} mt-2`} placeholder="Enter a short headline" onChange={(event) => patch({ headline: event.target.value.trim().toUpperCase() })} />
            ) : null}
          </Field>

          <details open className="rounded-xl border border-white/10">
            <summary className="cursor-pointer px-3 py-2 font-medium">Text and branding</summary>
            <div className="space-y-2 border-t border-white/8 px-3 py-3">
              <Toggler on={brief.showCreator} label="Show creator / speaker name" onChange={(showCreator) => patch({ showCreator })} />
              {brief.showCreator ? (
                <>
                  <input className={fieldClass} placeholder="Joseph Doe" value={brief.creatorName} onChange={(event) => patch({ creatorName: event.target.value })} />
                  <span className="block text-[10px] text-[#8d8d9c]">Prefix</span>
                  <SelectMenu label="Prefix" className={menuClass} value={brief.creatorPrefix} options={[{ value: 'by', label: 'by' }, { value: 'with', label: 'with' }, { value: '', label: 'None' }]} onChange={(value) => patch({ creatorPrefix: value as Brief['creatorPrefix'] })} />
                  <span className="block text-[10px] text-[#8d8d9c]">Role</span>
                  <input className={fieldClass} placeholder="Role, optional" value={brief.creatorRole} onChange={(event) => patch({ creatorRole: event.target.value })} />
                  <p className="rounded-lg bg-white/5 px-2 py-2 text-[11px]">{byline || 'Byline preview will appear here.'}</p>
                </>
              ) : null}
              <Toggler on={brief.showSubheadline} label="Add subheadline" onChange={(showSubheadline) => patch({ showSubheadline, subheadline: showSubheadline ? brief.subheadline : '' })} />
              {brief.showSubheadline ? <input className={fieldClass} placeholder="Optional supporting line" value={brief.subheadline} onChange={(event) => patch({ subheadline: event.target.value })} /> : null}
              <Toggler on={brief.showBadge} label="Add badge / tag" onChange={(showBadge) => patch({ showBadge, badge: showBadge ? brief.badge : '' })} />
              {brief.showBadge ? <input className={fieldClass} placeholder="e.g. NEW, 2026, LIVE" value={brief.badge} onChange={(event) => patch({ badge: event.target.value })} /> : null}
              <p className="text-[10px] leading-4 text-[#b7a6e6]">{typographyStatus(brief.style)}</p>
            </div>
          </details>
        </>
      ) : null}

      <Field label="Variations">
        <div className="flex gap-1.5">
          {THUMBNAIL_VARIATIONS.map((count) => (
            <Choice key={count} pressed={brief.variations === count} onClick={() => patch({ variations: count })}>{count}</Choice>
          ))}
        </div>
      </Field>

      <div className="flex flex-wrap gap-1.5">
        {(['personUrl', 'productUrl', 'objectUrl', 'logoUrl'] as const).map((key) => (
          <button key={key} type="button" className={cn('rounded-full border border-white/10 px-2 py-1', brief[key] && selectedWash)} onClick={() => { assetKey.current = key; assetRef.current?.click() }}>+ {labelFor(key)}{brief[key] ? ' ✓' : ''}</button>
        ))}
        <button type="button" className={cn('rounded-full border border-white/10 px-2 py-1', brief.referenceUrl && selectedWash)} onClick={() => setReferenceOpen(true)}>{brief.referenceUrl ? `✓ Reference · ${matchLabel(brief.matchMode)}` : '+ Reference thumbnail'}</button>
      </div>
      <p className="text-[10px] leading-4 text-[#8d8d9c]">Upload a person, product, or reference and it is sent with the generate request. Match Layout / Style / Both guides how a reference thumbnail is used. Headlines are never baked in by the image model.</p>

      {error ? <p className="text-xs text-[#ffb4b4]">{error}</p> : null}
      <button type="button" className="w-full rounded-xl bg-primary py-2.5 text-sm font-medium text-white" onClick={() => void generate(0)}>Generate thumbnails</button>

      {results.length > 0 && squint ? (
        <Result
          results={results}
          active={active}
          surface={surface}
          topic={topic}
          squint={squint}
          notice={notice}
          history={history}
          onPick={setActive}
          onSurface={setSurface}
          onEdit={() => setEditOpen(true)}
          onRegenerate={() => void generate(results.length, 'Regenerated from the same brief, with a different layout.')}
          onVariation={() => void addVariation(brief, byline, results, setResults, setActive, setHistory)}
          onUpscale={() => void upscale(brief, byline, active, setResults, setNotice)}
          onSave={() => { const url = results[active]; if (url) addToUploads(url, active) }}
        />
      ) : null}

      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) rememberFile(file, (url, name) => patch({ mainUrl: url, mainName: name, start: 'image' })) }} />
      <input ref={assetRef} type="file" accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) rememberFile(file, (url) => patch({ [assetKey.current]: url })) }} />
      <input ref={referenceRef} type="file" accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) rememberFile(file, (url, name) => { patch({ referenceUrl: url, referenceTitle: name, matchMode: 'both' }); setReferenceOpen(false) }) }} />

      {referenceOpen ? (
        <Overlay title="Reference thumbnail" onClose={() => setReferenceOpen(false)}>
          <div className="grid grid-cols-2 gap-1.5">
            <Choice pressed={referenceSource === 'upload'} onClick={() => setReferenceSource('upload')}>Upload image</Choice>
            <Choice pressed={referenceSource === 'youtube'} onClick={() => setReferenceSource('youtube')}>Paste YouTube link</Choice>
          </div>
          {referenceSource === 'upload' ? (
            <button type="button" className="mt-3 w-full rounded-xl bg-primary py-2 text-sm text-white" onClick={() => referenceRef.current?.click()}>Choose image</button>
          ) : (
            <div className="mt-3 space-y-2">
              <input className={fieldClass} placeholder="https://www.youtube.com/watch?v=..." value={youtubeLink} onChange={(event) => setYoutubeLink(event.target.value)} />
              <button type="button" className="w-full rounded-xl bg-primary py-2 text-sm text-white" onClick={() => { const url = youtubeThumbnailUrl(youtubeLink); if (!url) { setError('Enter a valid YouTube video link.'); return } setError(null); patch({ referenceUrl: url, referenceTitle: 'YouTube thumbnail', matchMode: 'both' }); setReferenceOpen(false) }}>Use this thumbnail</button>
            </div>
          )}
          <p className="mt-3 text-[10px] leading-4 text-[#8d8d9c]">{MATCH_HELP[brief.matchMode]}</p>
          <div className="mt-2 grid gap-1.5">
            {THUMBNAIL_MATCH_MODES.map((mode) => (
              <Choice key={mode} pressed={brief.matchMode === mode} onClick={() => patch({ matchMode: mode })}>{matchLabel(mode)}</Choice>
            ))}
          </div>
        </Overlay>
      ) : null}

      {editOpen ? (
        <EditSheet
          brief={brief}
          onClose={() => setEditOpen(false)}
          onApply={(next, summary) => {
            patch(next)
            setHistory((items) => [...items, summary])
            setEditOpen(false)
            void generate(active, 'Edited thumbnail. The rest of the brief stayed in place.')
          }}
        />
      ) : null}
    </div>
  )
}

function saveToGallery(urls: string[], title: string): void {
  const clean = title.replace(/\.png$/i, '').trim() || 'Thumbnail'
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

function toPaint(brief: Brief, byline: string, variation: number, scale = 1): ThumbnailPaint {
  return {
    style: brief.style,
    emotion: brief.emotion,
    ratio: brief.ratio,
    model: brief.model,
    headline: brief.headline,
    includeText: brief.includeText,
    subheadline: brief.showSubheadline ? brief.subheadline : '',
    badge: brief.showBadge ? brief.badge : '',
    byline: brief.showCreator ? byline : '',
    mainUrl: brief.mainUrl,
    referenceUrl: brief.referenceUrl,
    matchMode: brief.matchMode,
    personUrl: brief.personUrl,
    productUrl: brief.productUrl,
    objectUrl: brief.objectUrl,
    logoUrl: brief.logoUrl,
    logoPosition: useBrandStore.getState().brand.logoPosition,
    variation,
    scale,
  }
}

function refine(brief: Brief, patch: (next: Partial<Brief>) => void, setError: (value: string | null) => void): void {
  const source = (brief.topic || brief.imageTopic).trim()
  if (!source) {
    setError('Add a topic first.')
    return
  }
  const base = suggestHeadlines(source)
  const headlines = [base[1], base[0], base[2]].filter((item): item is string => Boolean(item))
  patch({ headlines, headline: headlines[0] ?? '' })
  setError(null)
}

function useTimelinePicture(patch: (next: Partial<Brief>) => void): boolean {
  const state = useEditorStore.getState()
  const picture = state.clips.find((clip) => clip.track === 'video' && state.currentTimeMs >= clip.timelineStartMs && state.currentTimeMs < clip.timelineStartMs + clip.durationMs) ?? state.clips.find((clip) => clip.track === 'video')
  const url = picture?.kind === 'image' ? picture.url : picture?.posterUrl
  if (!picture || !url) return false
  patch({ mainUrl: url, mainName: picture.name, start: 'image' })
  return true
}

async function addVariation(brief: Brief, byline: string, results: string[], setResults: (urls: string[]) => void, setActive: (index: number) => void, setHistory: (update: (items: string[]) => string[]) => void): Promise<void> {
  const url = await paintThumbnail(toPaint(brief, byline, results.length + 1))
  setResults([...results, url])
  setActive(results.length)
  saveToGallery([url], brief.headline || 'Thumbnail')
  setHistory((items) => [...items, 'Created a related variation'])
}

async function upscale(brief: Brief, byline: string, active: number, setResults: (update: (urls: string[]) => string[]) => void, setNotice: (value: string) => void): Promise<void> {
  const url = await paintThumbnail(toPaint(brief, byline, active, 2))
  setResults((urls) => urls.map((item, index) => (index === active ? url : item)))
  saveToGallery([url], brief.headline || 'Thumbnail')
  setNotice('Upscaled this thumbnail. The wording and layout stayed the same.')
}

function Result({
  results,
  active,
  surface,
  topic,
  squint,
  notice,
  history,
  onPick,
  onSurface,
  onEdit,
  onRegenerate,
  onVariation,
  onUpscale,
  onSave,
}: {
  results: string[]
  active: number
  surface: 'original' | 'mobile' | 'desktop'
  topic: string
  squint: SquintResult
  notice: string | null
  history: string[]
  onPick: (index: number) => void
  onSurface: (surface: 'original' | 'mobile' | 'desktop') => void
  onEdit: () => void
  onRegenerate: () => void
  onVariation: () => void
  onUpscale: () => void
  onSave: () => void
}): ReactElement {
  const url = results[active] ?? ''
  const label = squint.status === 'strong' ? 'Strong' : squint.status === 'good' ? 'Good' : 'Needs improvement'
  return (
    <div className="space-y-3 border-t border-white/8 pt-3">
      <div className="flex gap-1">
        {results.map((item, index) => (
          <button key={item} type="button" className={cn('h-10 w-16 overflow-hidden rounded-md border', index === active ? 'border-primary' : 'border-white/10')} onClick={() => onPick(index)}>
            <img src={item} alt={`Variation ${index + 1}`} className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-1">
        {(['original', 'mobile', 'desktop'] as const).map((mode) => (
          <Choice key={mode} pressed={surface === mode} onClick={() => onSurface(mode)}>{mode === 'original' ? 'Original' : mode === 'mobile' ? 'YouTube Mobile' : 'YouTube Desktop'}</Choice>
        ))}
      </div>
      <p className="text-[10px] text-[#8d8d9c]">Preview only. The generated file stays the same.</p>
      <Feed surface={surface} url={url} topic={topic} />
      <div className="flex items-center gap-3">
        <img src={url} alt="" className="w-[150px] rounded-md" />
        <div>
          <p className="text-[10px] text-[#8d8d9c]">150px mobile squint test</p>
          <p className="mt-1 font-medium text-white">Mobile readability: {label}</p>
          <p className="mt-1 text-[10px] leading-4 text-[#b7b7c4]">{squint.summary}</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" className="rounded-lg border border-primary/40 bg-primary/15 py-2" onClick={onEdit}>Edit</button>
        <button type="button" className="rounded-lg border border-white/10 py-2" onClick={onRegenerate}>Regenerate</button>
        <button type="button" className="rounded-lg border border-white/10 py-2" onClick={onVariation}>Create variation</button>
        <button type="button" className="rounded-lg border border-white/10 py-2" onClick={onUpscale}>Upscale</button>
      </div>
      <a className="block rounded-lg border border-white/10 py-2 text-center" href={url} download={`${topic || 'thumbnail'}.png`}>Download</a>
      <button type="button" className="w-full rounded-xl bg-primary py-2 text-sm font-medium text-white" onClick={onSave}>Add to Uploads</button>
      {notice ? <p className="text-[11px] text-[#c4b5fd]">{notice}</p> : null}
      <p className="text-[10px] text-[#8d8d9c]">{history.length ? `Edit history: ${history.join(' → ')}` : 'No edits yet.'}</p>
    </div>
  )
}

function Feed({ surface, url, topic }: { surface: 'original' | 'mobile' | 'desktop'; url: string; topic: string }): ReactElement {
  if (surface === 'original') return <img src={url} alt="" className="w-full rounded-xl" />
  return (
    <div className={cn('rounded-xl bg-[#0f0f14] p-2', surface === 'mobile' ? 'mx-auto w-40' : 'w-full')}>
      <img src={url} alt="" className="aspect-video w-full rounded-lg object-cover" />
      <p className="mt-2 line-clamp-2 text-[11px] text-white">{topic || 'Your video'}</p>
      <p className="text-[10px] text-[#8d8d9c]">Your channel · preview</p>
    </div>
  )
}

function Progress({ stage }: { stage: Stage }): ReactElement {
  const index = stages.findIndex((item) => item[0] === stage)
  return (
    <ol className="space-y-1.5">
      {stages.filter((item) => item[0] !== 'refining' || stage === 'refining').map(([id, label], visibleIndex) => {
        const order = stages.findIndex((item) => item[0] === id)
        const done = order < index
        const current = order === index
        return <li key={id} className={cn('rounded-lg border border-white/8 px-2 py-1.5', current && selectedWash, done && 'text-[#b7b7c4]')}>{done ? '✓ ' : `${visibleIndex + 1}. `}{label}</li>
      })}
    </ol>
  )
}

function EditSheet({ brief, onClose, onApply }: { brief: Brief; onClose: () => void; onApply: (next: Partial<Brief>, summary: string) => void }): ReactElement {
  const [mode, setMode] = useState<'replace' | 'visual' | 'text' | 'style'>('replace')
  const [instruction, setInstruction] = useState('')
  const [headline, setHeadline] = useState(brief.headline)
  const [style, setStyle] = useState(brief.style)
  const [note, setNote] = useState('')
  const replaceRef = useRef<HTMLInputElement>(null)
  const [replacement, setReplacement] = useState<string | null>(null)

  function apply(): void {
    if (mode === 'replace') {
      if (!replacement) {
        setNote('Choose a replacement image first.')
        return
      }
      onApply({ mainUrl: replacement, mainName: 'Replacement image' }, ['Replaced the main image', instruction].filter(Boolean).join(' · '))
      return
    }
    if (mode === 'text') {
      onApply({ headline: headline.trim().toUpperCase() || brief.headline }, ['Text edit', headline, instruction].filter(Boolean).join(' · ') || 'Text edit')
      return
    }
    if (mode === 'style') {
      onApply({ style }, ['Style edit', style, instruction].filter(Boolean).join(' · '))
      return
    }
    onApply({}, ['Visual note', instruction].filter(Boolean).join(': ') || 'Visual note kept with the recipe')
  }

  return (
    <Overlay title="Edit thumbnail" onClose={onClose}>
      <textarea className={fieldClass} placeholder="What should change? Anything you leave out stays." value={instruction} onChange={(event) => setInstruction(event.target.value)} />
      <div className="mt-2 grid grid-cols-2 gap-1.5">
        <Choice pressed={mode === 'replace'} onClick={() => setMode('replace')}>Replace image</Choice>
        <Choice pressed={mode === 'visual'} onClick={() => setMode('visual')}>Edit visual</Choice>
        <Choice pressed={mode === 'text'} onClick={() => setMode('text')}>Edit text</Choice>
        <Choice pressed={mode === 'style'} onClick={() => setMode('style')}>Edit style</Choice>
      </div>
      {mode === 'replace' ? <button type="button" className="mt-3 w-full rounded-lg border border-white/10 py-2" onClick={() => replaceRef.current?.click()}>{replacement ? 'Replacement ready' : 'Choose replacement'}</button> : null}
      {mode === 'text' ? <input className={`${fieldClass} mt-3`} value={headline} onChange={(event) => setHeadline(event.target.value)} /> : null}
      {mode === 'style' ? <div className="mt-3"><SelectMenu label="Edit style" className={menuClass} value={style} options={['Keep current style', ...THUMBNAIL_STYLES]} onChange={(value) => setStyle(value === 'Keep current style' ? brief.style : (value as ThumbnailStyleName))} /></div> : null}
      {note ? <p className="mt-2 text-[11px] text-[#ffb4b4]">{note}</p> : null}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" className="rounded-lg border border-white/10 py-2" onClick={onClose}>Cancel</button>
        <button type="button" className="rounded-lg bg-primary py-2 text-white" onClick={apply}>Apply edit</button>
      </div>
      <input ref={replaceRef} type="file" accept="image/*" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) setReplacement(URL.createObjectURL(file)) }} />
    </Overlay>
  )
}

function Overlay({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }): ReactElement {
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/60 p-4">
      <div className="max-h-[80vh] w-full max-w-md overflow-auto rounded-2xl border border-white/10 bg-[#12121a] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-medium text-white">{title}</h3>
          <button type="button" className="px-2 text-lg" onClick={onClose} aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }): ReactElement {
  return (
    <div>
      <span className="mb-1.5 block text-[11px] font-medium text-[#f4f4f8]">{label}</span>
      {children}
    </div>
  )
}

function Toggler({ on, label, hint, onChange }: { on: boolean; label: string; hint?: string; onChange: (next: boolean) => void }): ReactElement {
  return (
    <button type="button" role="switch" aria-checked={on} className="flex w-full items-center justify-between gap-3 text-left" onClick={() => onChange(!on)}>
      <span className="min-w-0">
        <span className="block text-xs text-[#f4f4f8]">{label}</span>
        {hint ? <span className="mt-0.5 block text-[10px] leading-4 text-[#8d8d9c]">{hint}</span> : null}
      </span>
      <span className={cn('relative h-4 w-7 shrink-0 rounded-full transition duration-200 ease-out', on ? 'bg-primary' : 'bg-white/15')} aria-hidden="true">
        <span className={cn('absolute top-0.5 size-3 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.35)] transition duration-200 ease-out', on ? 'left-3.5' : 'left-0.5')} />
      </span>
    </button>
  )
}

function Choice({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }): ReactElement {
  return (
    <button type="button" aria-pressed={pressed} className={cn('rounded-lg border border-white/10 px-2 py-1.5 text-[11px]', pressed && selectedWash)} onClick={onClick}>
      {children}
    </button>
  )
}

function labelFor(key: AssetKey): string {
  if (key === 'personUrl') return 'Person'
  if (key === 'productUrl') return 'Product'
  if (key === 'objectUrl') return 'Object'
  return 'Logo'
}

function matchLabel(mode: ThumbnailMatchMode): string {
  if (mode === 'layout') return 'Match Layout'
  if (mode === 'style') return 'Match Style'
  return 'Match Both'
}
