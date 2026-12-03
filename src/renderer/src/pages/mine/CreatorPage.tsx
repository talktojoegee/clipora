import { Calendar, Clock, Plus, X, Zap } from 'lucide-react'
import { useEffect, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import { resolveQuick, stagger, type QuickSlot } from '@renderer/data/creator-plan'
import { formatClock } from '@renderer/lib/time'
import { cn } from '@renderer/lib/utils'
import { DateTimeField, PlatformMark, Switch } from '@renderer/pages/mine/creator-controls'
import { ClipFilm } from '@renderer/pages/mine/MineResults'
import { useCreatorStore, type CreatorPost } from '@renderer/stores/creator-store'
import { useEditorStore } from '@renderer/stores/editor-store'
import { categories, useMineStore, type Nugget } from '@renderer/stores/mine-store'

const platforms = [
  { id: 'tiktok', name: 'TikTok', window: '6–9 PM' },
  { id: 'instagram', name: 'Instagram Reels', window: '9–11 AM' },
  { id: 'shorts', name: 'YouTube Shorts', window: '12–3 PM' },
  { id: 'youtube', name: 'YouTube', window: '7–9 PM' },
  { id: 'facebook', name: 'Facebook', window: '1–3 PM' },
  { id: 'linkedin', name: 'LinkedIn', window: '8–10 AM' },
] as const

const tagIdeas: Record<(typeof categories)[number], string[]> = {
  'Auto-Detect': ['#shorts', '#clips'],
  Sermon: ['#sermon', '#faith'],
  Podcast: ['#podcast', '#interview'],
  Interview: ['#interview', '#podcast'],
  Lecture: ['#learning', '#education'],
  Comedy: ['#comedy', '#funny'],
  Motivational: ['#motivation', '#habits'],
}

type ScheduleMode = 'quick' | 'custom' | 'recurring'

export function CreatorPage(): ReactElement {
  const navigate = useNavigate()
  const nuggets = useMineStore((state) => state.nuggets)
  const source = useMineStore((state) => state.source)
  const category = useMineStore((state) => state.category)
  const posts = useCreatorStore((state) => state.posts)
  const addPosts = useCreatorStore((state) => state.addPosts)
  const removePost = useCreatorStore((state) => state.removePost)
  const [selected, setSelected] = useState<string[]>([])
  const [touched, setTouched] = useState(false)
  const [focusId, setFocusId] = useState<string | null>(null)
  const [chosenPlatforms, setChosenPlatforms] = useState<string[]>(['tiktok', 'instagram', 'shorts'])
  const [mode, setMode] = useState<ScheduleMode>('quick')
  const [quick, setQuick] = useState<QuickSlot>('now')
  const [custom, setCustom] = useState('')
  const [repeat, setRepeat] = useState<'daily' | 'weekly'>('weekly')
  const [captionOn, setCaptionOn] = useState(true)
  const [caption, setCaption] = useState('')
  const [hashtagsOn, setHashtagsOn] = useState(true)
  const [hashtags, setHashtags] = useState<string[]>([])
  const [tagDraft, setTagDraft] = useState('')
  const [advancedOpen, setAdvancedOpen] = useState(true)
  const [queueOpen, setQueueOpen] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    if (touched) return
    setSelected(nuggets.map((nugget) => nugget.id))
  }, [nuggets, touched])

  const chosen = nuggets.filter((nugget) => selected.includes(nugget.id))
  const focus = nuggets.find((nugget) => nugget.id === focusId) ?? chosen[0] ?? nuggets[0] ?? null
  const now = Date.now()
  const today = resolveQuick('today', now)
  const hour = resolveQuick('hour', now)
  const tomorrow = resolveQuick('tomorrow', now)
  const week = resolveQuick('week', now)

  function toggleClip(id: string): void {
    setTouched(true)
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
  }

  function addTag(raw: string): void {
    const next = raw.trim().replace(/\s+/g, '')
    if (!next) return
    const tag = next.startsWith('#') ? next : `#${next}`
    setHashtags((current) => (current.includes(tag) ? current : [...current, tag].slice(0, 12)))
    setTagDraft('')
  }

  function openStudio(nugget: Nugget): void {
    if (!nugget.playable || !source) {
      setNotice('This cut needs the local file before Studio can open it.')
      return
    }
    useEditorStore.getState().loadRange(
      {
        assetId: source.id,
        name: nugget.title,
        url: source.url,
        durationMs: nugget.endMs - nugget.startMs,
        peaks: source.peaks,
        sourceStartMs: nugget.startMs,
      },
      '/creator',
    )
    navigate('/studio')
  }

  function save(kind: 'draft' | 'queued'): void {
    if (chosen.length === 0) {
      setNotice('Pick at least one clip. Cut a video on Home if this list is empty.')
      return
    }
    if (chosenPlatforms.length === 0) {
      setNotice('Choose where it should go. No account is connected yet.')
      return
    }
    const timing = kind === 'draft' ? null : resolveTiming(mode, quick, custom, repeat, now)
    if (timing && 'error' in timing) {
      setNotice(timing.error)
      return
    }
    const start = timing && 'at' in timing ? timing.at : null
    const times = start == null ? chosen.map(() => null) : stagger(start, chosen.length)
    const created: CreatorPost[] = chosen.map((clip, index) => ({
      id: crypto.randomUUID(),
      savedAt: Date.now(),
      kind,
      clipTitles: [clip.title],
      platforms: platforms.filter((item) => chosenPlatforms.includes(item.id)).map((item) => item.name),
      caption: captionOn ? caption.trim() : '',
      hashtags: hashtagsOn ? hashtags : [],
      whenAt: times[index] ?? null,
      whenLabel: times[index] != null ? formatWhen(times[index] as number) : 'Draft',
      repeat: mode === 'recurring' && kind === 'queued' ? repeat : 'none',
    }))
    addPosts(created)
    setQueueOpen(true)
    const shifted = timing && 'shifted' in timing && timing.shifted
    const spaced = created.length > 1 && kind === 'queued' ? ' Each following clip is 15 minutes later.' : ''
    const passed = shifted ? ' 7:00 PM today has passed, so the first time is tomorrow.' : ''
    const repeatNote = mode === 'recurring' && kind === 'queued' ? ' The repeat is saved with the queue. Clipora does not post on its own.' : ''
    setNotice(
      kind === 'draft'
        ? 'Draft saved on this Mac. Nothing was sent.'
        : `Added ${created.length} to the queue on this Mac.${passed}${spaced}${repeatNote} Nothing was published.`,
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Schedule</h1>
          <p className="mt-1 text-sm text-[#9aa3b8]">Line up clips for later. The list stays on this Mac until an account is connected.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="h-10 rounded-lg border border-white/10 px-4 text-sm" onClick={() => save('draft')}>
            Save draft
          </button>
          <button type="button" className="h-10 rounded-lg bg-primary px-4 text-sm font-medium text-white" onClick={() => save('queued')}>
            Add to queue ({chosen.length})
          </button>
        </div>
      </div>
      {notice ? <p className="mt-4 rounded-xl border border-white/10 bg-[#121826] px-4 py-3 text-sm text-[#d5dbea]">{notice}</p> : null}

      {queueOpen ? (
        <Queue posts={posts} onClose={() => setQueueOpen(false)} onRemove={removePost} />
      ) : (
        <div className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
          <div className="grid gap-4">
            <section className="rounded-2xl border border-white/8 bg-[#121826] p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold">Clips{nuggets.length === 0 ? '' : ` · ${chosen.length} picked`}</h2>
                <button
                  type="button"
                  className="text-xs text-[#9aa3b8] hover:text-white"
                  onClick={() => {
                    setTouched(true)
                    setSelected([])
                  }}
                >
                  Clear
                </button>
              </div>
              {nuggets.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-white/10 px-4 py-8 text-center">
                  <p className="text-sm text-[#c5ccda]">No clips yet. A cut from Home shows up in this list.</p>
                  <button type="button" className="mt-3 h-9 rounded-lg bg-primary px-3 text-sm text-white" onClick={() => navigate('/')}>
                    Cut a video
                  </button>
                </div>
              ) : (
                <ul className="mt-3 grid gap-2">
                  {nuggets.map((nugget) => (
                    <li key={nugget.id}>
                      <div className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${focus?.id === nugget.id ? 'border-primary' : 'border-white/8'}`}>
                        <Switch hideLabel on={selected.includes(nugget.id)} label={`Include ${nugget.title}`} onChange={() => toggleClip(nugget.id)} />
                        <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setFocusId(nugget.id)}>
                          <span className="grid h-12 w-16 shrink-0 place-items-center rounded-lg bg-[#0c1220] text-[10px] text-[#9aa3b8]">
                            {formatClock(nugget.endMs - nugget.startMs)}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{nugget.title}</span>
                            <span className="mt-1 inline-block rounded-full bg-white/8 px-2 py-0.5 text-[10px] text-[#c5ccda]">{category}</span>
                          </span>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <button type="button" className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/10 text-sm text-[#c5ccda]" onClick={() => navigate('/')}>
                <Plus className="size-4" />
                Cut another video
              </button>
            </section>

            <section className="rounded-2xl border border-white/8 bg-[#121826] p-4">
              <h2 className="text-sm font-semibold">Preview</h2>
              {focus && source?.url && focus.playable ? (
                <div className="mt-3">
                  <ClipFilm url={source.url} startMs={focus.startMs} endMs={focus.endMs} />
                  <p className="mt-2 text-sm">{focus.title}</p>
                </div>
              ) : (
                <p className="mt-3 text-sm leading-6 text-[#9aa3b8]">
                  {focus ? `${focus.title} plays once the video is on this Mac.` : 'Pick a clip to watch it here.'}
                </p>
              )}
              {focus ? (
                <button type="button" className="mt-3 h-9 rounded-lg border border-white/10 px-3 text-xs" onClick={() => openStudio(focus)}>
                  Open in Studio
                </button>
              ) : null}
            </section>
          </div>

          <div className="grid gap-4">
            <section className="rounded-2xl border border-white/8 bg-[#121826] p-4">
              <h2 className="text-sm font-semibold">Where it goes</h2>
              <p className="mt-1 text-xs leading-5 text-[#8b93a7]">A usual time of day for each place. No account is connected, so these are reminders.</p>
              <ul className="mt-3 grid grid-cols-2 gap-2 xl:grid-cols-3">
                {platforms.map((platform) => {
                  const on = chosenPlatforms.includes(platform.id)
                  return (
                    <li key={platform.id}>
                      <button
                        type="button"
                        aria-pressed={on}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-xl border p-3 text-left transition duration-200',
                          on ? 'border-primary/50 bg-primary/15 text-white' : 'border-white/10 hover:bg-white/[0.03]',
                        )}
                        onClick={() =>
                          setChosenPlatforms((current) =>
                            current.includes(platform.id) ? current.filter((id) => id !== platform.id) : [...current, platform.id],
                          )
                        }
                      >
                        <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', on ? 'bg-primary/20 text-white' : 'bg-white/6 text-[#d5dbea]')}>
                          <PlatformMark id={platform.id} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">{platform.name}</span>
                          <span className="mt-0.5 block text-[11px] text-[#9aa3b8]">Around {platform.window}</span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>

            <section className="rounded-2xl border border-white/8 bg-[#121826] p-4">
              <h2 className="text-sm font-semibold">When</h2>
              <div className="mt-3 flex flex-wrap gap-2 text-sm" role="tablist" aria-label="When to queue">
                {(
                  [
                    ['quick', 'Soon'],
                    ['custom', 'Pick a time'],
                    ['recurring', 'Repeat'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={mode === id}
                    className={cn(
                      'rounded-full px-3 py-1.5 transition duration-200',
                      mode === id ? 'bg-primary/15 text-white shadow-[0_0_0_1px_rgba(236,96,40,0.45)]' : 'text-[#8b93a7] hover:bg-white/[0.04]',
                    )}
                    onClick={() => setMode(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {mode === 'quick' ? (
                <div className="mt-3 grid grid-cols-2 gap-2 xl:grid-cols-5">
                  <SlotButton active={quick === 'now'} icon={<Zap className="size-4" />} title="Right away" detail="Queued here" onClick={() => setQuick('now')} />
                  <SlotButton active={quick === 'hour'} icon={<Clock className="size-4" />} title="In an hour" detail={formatWhen(hour.at)} onClick={() => setQuick('hour')} />
                  <SlotButton active={quick === 'today'} icon={<Calendar className="size-4" />} title={today.shifted ? 'Tomorrow' : 'Today'} detail="7:00 PM" onClick={() => setQuick('today')} />
                  <SlotButton active={quick === 'tomorrow'} icon={<Calendar className="size-4" />} title="Tomorrow" detail="9:00 AM" onClick={() => setQuick('tomorrow')} />
                  <SlotButton active={quick === 'week'} icon={<Calendar className="size-4" />} title="Next Week" detail={formatWhen(week.at)} onClick={() => setQuick('week')} />
                </div>
              ) : null}
              {mode === 'custom' ? (
                <div className="mt-3">
                  <DateTimeField value={custom} onChange={setCustom} />
                </div>
              ) : null}
              {mode === 'recurring' ? (
                <div className="mt-3">
                  <div className="flex gap-2">
                    <button type="button" className={repeat === 'daily' ? 'rounded-full bg-primary/15 px-3 py-1.5 text-sm text-white shadow-[0_0_0_1px_rgba(236,96,40,0.45)]' : 'rounded-full border border-white/10 px-3 py-1.5 text-sm'} onClick={() => setRepeat('daily')}>
                      Every day
                    </button>
                    <button type="button" className={repeat === 'weekly' ? 'rounded-full bg-primary/15 px-3 py-1.5 text-sm text-white shadow-[0_0_0_1px_rgba(236,96,40,0.45)]' : 'rounded-full border border-white/10 px-3 py-1.5 text-sm'} onClick={() => setRepeat('weekly')}>
                      Every week
                    </button>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-[#9aa3b8]">
                    First time {formatWhen(repeat === 'daily' ? tomorrow.at : week.at)}. The repeat is saved with the queue. Clipora does not post on its own.
                  </p>
                </div>
              ) : null}
            </section>

            <section className="rounded-2xl border border-white/8 bg-[#121826] p-4">
              <button type="button" className="flex w-full items-center justify-between text-sm font-semibold" aria-expanded={advancedOpen} onClick={() => setAdvancedOpen((open) => !open)}>
                Caption and tags
                <span className="text-[#8b93a7]">{advancedOpen ? 'Hide' : 'Show'}</span>
              </button>
              {advancedOpen ? (
                <div className="mt-3 grid gap-3">
                  <Switch on={captionOn} label="Caption" onChange={setCaptionOn} />
                  <textarea
                    value={caption}
                    maxLength={2200}
                    disabled={!captionOn}
                    placeholder="Open with the point. The first line is what people read."
                    className="min-h-20 rounded-xl border border-white/10 bg-[#0c1220] px-3 py-2 text-sm outline-none disabled:opacity-40"
                    onChange={(event) => setCaption(event.target.value)}
                  />
                  <p className="text-right text-[11px] text-[#8b93a7]">{caption.length}/2200</p>
                  <Switch on={hashtagsOn} label="Hashtags" onChange={setHashtagsOn} />
                  <div className="flex flex-wrap gap-2">
                    {hashtags.map((tag) => (
                      <button key={tag} type="button" className="inline-flex items-center gap-1 rounded-full bg-white/8 px-2 py-1 text-xs" onClick={() => setHashtags((current) => current.filter((item) => item !== tag))}>
                        {tag}
                        <X className="size-3" />
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {tagIdeas[category].filter((tag) => !hashtags.includes(tag)).map((tag) => (
                      <button key={tag} type="button" className="rounded-full border border-white/10 px-2 py-1 text-xs text-[#c5ccda]" onClick={() => addTag(tag)}>
                        {tag}
                      </button>
                    ))}
                  </div>
                  <input
                    value={tagDraft}
                    disabled={!hashtagsOn}
                    placeholder="Add a tag"
                    className="h-10 rounded-lg border border-white/10 bg-[#0c1220] px-3 text-sm outline-none disabled:opacity-40"
                    onChange={(event) => setTagDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        addTag(tagDraft)
                      }
                    }}
                  />
                </div>
              ) : null}
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/8 bg-[#121826] px-4 py-3">
              <p className="max-w-xl text-xs leading-5 text-[#9aa3b8]">
                The queue stays on this Mac. Publishing waits until TikTok, Instagram, YouTube, Facebook, or LinkedIn is connected.
              </p>
              <button type="button" className="h-9 rounded-lg border border-white/10 px-3 text-xs" onClick={() => setQueueOpen(true)}>
                See the queue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function SlotButton({
  active,
  icon,
  title,
  detail,
  onClick,
}: {
  active: boolean
  icon: ReactElement
  title: string
  detail: string
  onClick: () => void
}): ReactElement {
  return (
    <button type="button" className={cn('rounded-xl border p-3 text-left transition duration-200', active ? 'border-primary/50 bg-primary/15' : 'border-white/10 hover:bg-white/[0.03]')} onClick={onClick}>
      <span className="text-primary">{icon}</span>
      <span className="mt-2 block text-sm font-medium">{title}</span>
      <span className="mt-1 block text-[11px] text-[#9aa3b8]">{detail}</span>
    </button>
  )
}

function Queue({ posts, onClose, onRemove }: { posts: CreatorPost[]; onClose: () => void; onRemove: (id: string) => void }): ReactElement {
  return (
    <section className="mt-5 rounded-2xl border border-white/8 bg-[#121826] p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Queue</h2>
        <button type="button" className="text-xs text-[#9aa3b8] hover:text-white" onClick={onClose}>
          Back to the plan
        </button>
      </div>
      {posts.length === 0 ? (
        <p className="mt-6 text-sm text-[#9aa3b8]">Nothing is queued yet. A draft or a planned time stays on this Mac.</p>
      ) : (
        <ul className="mt-3 grid gap-2">
          {posts.map((post) => (
            <li key={post.id} className="flex items-start justify-between gap-3 rounded-xl border border-white/8 px-3 py-3">
              <div>
                <p className="text-sm font-medium">{post.clipTitles.join(', ')}</p>
                <p className="mt-1 text-xs text-[#9aa3b8]">
                  {post.kind === 'draft' ? 'Draft' : post.whenLabel} · {post.platforms.join(', ') || 'No platform'}
                  {post.repeat !== 'none' ? ` · ${post.repeat}` : ''}
                </p>
                <p className="mt-1 text-xs text-[#8b93a7]">Saved on this Mac.</p>
              </div>
              <button type="button" className="text-xs text-[#c5ccda]" onClick={() => onRemove(post.id)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function resolveTiming(
  mode: ScheduleMode,
  quick: QuickSlot,
  custom: string,
  repeat: 'daily' | 'weekly',
  now: number,
): { at: number; shifted: boolean } | { error: string } {
  if (mode === 'custom') {
    const parsed = Date.parse(custom)
    if (!Number.isFinite(parsed) || parsed <= now) return { error: 'Choose a date and time that is still ahead.' }
    return { at: parsed, shifted: false }
  }
  if (mode === 'recurring') return resolveQuick(repeat === 'daily' ? 'tomorrow' : 'week', now)
  return resolveQuick(quick, now)
}

function formatWhen(ms: number): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ms))
}
