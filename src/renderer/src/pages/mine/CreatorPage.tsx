import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Calendar, Clock, Plus, Send, X, Zap } from 'lucide-react'
import { useEffect, useState, type ReactElement } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConnectAccountModal } from '@renderer/components/ConnectAccountModal'
import { resolveQuick, stagger, type QuickSlot } from '@renderer/data/creator-plan'
import { accountPlatformFor, type CreatorDestinationId } from '@renderer/data/social-platforms'
import { formatClock } from '@renderer/lib/time'
import { cn } from '@renderer/lib/utils'
import { DateTimeField, PlatformMark, Switch } from '@renderer/pages/mine/creator-controls'
import { ClipFilm } from '@renderer/pages/mine/MineResults'
import { getDesktop, unwrap } from '@renderer/services/desktop'
import { deliverSchedulePost } from '@renderer/services/schedule-runner'
import { useCreatorStore, type CreatorPost } from '@renderer/stores/creator-store'
import { useEditorStore } from '@renderer/stores/editor-store'
import { categories, useMineStore, type Nugget } from '@renderer/stores/mine-store'
import type { SocialPlatformId } from '@shared/schemas/ipc'

const destinations = [
  { id: 'tiktok' as const, name: 'TikTok', window: '6–9 PM' },
  { id: 'instagram' as const, name: 'Instagram Reels', window: '9–11 AM' },
  { id: 'shorts' as const, name: 'YouTube Shorts', window: '12–3 PM' },
  { id: 'youtube' as const, name: 'YouTube', window: '7–9 PM' },
  { id: 'facebook' as const, name: 'Facebook', window: '1–3 PM' },
  { id: 'linkedin' as const, name: 'LinkedIn', window: '8–10 AM' },
]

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
  const [delivering, setDelivering] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [touched, setTouched] = useState(false)
  const [focusId, setFocusId] = useState<string | null>(null)
  const [chosenPlatforms, setChosenPlatforms] = useState<CreatorDestinationId[]>(['tiktok', 'instagram', 'shorts'])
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
  const [connectPlatform, setConnectPlatform] = useState<SocialPlatformId | null>(null)
  const [disconnecting, setDisconnecting] = useState<SocialPlatformId | null>(null)
  const queryClient = useQueryClient()
  const accounts = useQuery({
    queryKey: ['social-accounts'],
    queryFn: async () => unwrap(await getDesktop().social.list()),
  })
  const connected = new Map((accounts.data ?? []).map((account) => [account.platform, account]))
  const connectedCount = connected.size

  useEffect(() => {
    const seed = useMineStore.getState().scheduleSeedId
    if (seed && nuggets.some((nugget) => nugget.id === seed)) {
      setTouched(true)
      setSelected([seed])
      setFocusId(seed)
      useMineStore.getState().setScheduleSeedId(null)
      setNotice('This cut is ready to schedule. Schedule now opens the upload page; later times wait on this Mac.')
      return
    }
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

  async function save(kind: 'draft' | 'queued'): Promise<void> {
    if (delivering) return
    if (chosen.length === 0) {
      setNotice('Pick at least one clip. Cut a video on Home if this list is empty.')
      return
    }
    if (chosenPlatforms.length === 0) {
      setNotice('Choose where it should go, then connect that account if it is not linked yet.')
      return
    }
    const timing = kind === 'draft' ? null : resolveTiming(mode, quick, custom, repeat, now)
    if (timing && 'error' in timing) {
      setNotice(timing.error)
      return
    }
    const start = timing && 'at' in timing ? timing.at : null
    const times = start == null ? chosen.map(() => null) : stagger(start, chosen.length)
    const picked = destinations.filter((item) => chosenPlatforms.includes(item.id))
    const created: CreatorPost[] = chosen.map((clip, index) => {
      const whenAt = times[index] ?? null
      const dueNow = kind === 'queued' && whenAt != null && whenAt <= Date.now() + 2_000
      return {
        id: crypto.randomUUID(),
        savedAt: Date.now(),
        kind,
        status: kind === 'draft' ? 'draft' : dueNow ? 'ready' : 'waiting',
        clipId: clip.id,
        clipTitles: [clip.title],
        destinations: picked.map((item) => item.id),
        platforms: picked.map((item) => item.name),
        caption: captionOn ? caption.trim() : '',
        hashtags: hashtagsOn ? hashtags : [],
        whenAt,
        whenLabel: whenAt != null ? formatWhen(whenAt) : 'Draft',
        repeat: mode === 'recurring' && kind === 'queued' ? repeat : 'none',
        detail:
          kind === 'draft'
            ? 'Draft on this Mac.'
            : dueNow
              ? 'Posting to connected accounts…'
              : `Waiting until ${whenAt != null ? formatWhen(whenAt) : 'later'} on this Mac.`,
        mediaPath: clip.localVideoPath ?? null,
        openedAt: null,
      }
    })
    addPosts(created)
    setQueueOpen(true)

    if (kind === 'draft') {
      setNotice('Draft saved on this Mac. Nothing was sent.')
      return
    }

    const immediate = created.filter((post) => post.status === 'ready')
    const waiting = created.length - immediate.length
    if (immediate.length === 0) {
      const shifted = timing && 'shifted' in timing && timing.shifted
      const spaced = created.length > 1 ? ' Each following clip is 15 minutes later.' : ''
      const passed = shifted ? ' 7:00 PM today has passed, so the first time is tomorrow.' : ''
      setNotice(
        `Scheduled ${created.length} on this Mac.${passed}${spaced} When the time arrives and Clipora is open, it posts to connected accounts in the background.`,
      )
      return
    }

    setDelivering(true)
    setNotice(waiting > 0 ? `Posting ${immediate.length} now. ${waiting} stay waiting on this Mac.` : 'Posting to connected accounts…')
    try {
      for (const post of immediate) {
        await deliverSchedulePost(post)
      }
      const latest = useCreatorStore.getState().posts.filter((post) => immediate.some((item) => item.id === post.id))
      const published = latest.filter((post) => post.status === 'published').length
      const failed = latest.filter((post) => post.status === 'failed').length
      setNotice(
        waiting > 0
          ? `Posted ${published}${failed ? `, ${failed} failed` : ''}. ${waiting} still waiting on this Mac.`
          : published > 0 && failed === 0
            ? `Posted ${published} to connected accounts.`
            : published > 0
              ? `Posted ${published}. ${failed} failed.`
              : latest[0]?.detail || 'Nothing was posted. Connect accounts with posting access, then retry.',
      )
    } finally {
      setDelivering(false)
    }
  }

  async function disconnectAccount(platform: SocialPlatformId): Promise<void> {
    setDisconnecting(platform)
    try {
      await unwrap(await getDesktop().social.disconnect({ platform }))
      await queryClient.invalidateQueries({ queryKey: ['social-accounts'] })
      setNotice('Account removed from this Mac.')
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'That account could not be disconnected.')
    } finally {
      setDisconnecting(null)
    }
  }

  const scheduleTiming = resolveTiming(mode, quick, custom, repeat, now)
  const scheduleReady = chosen.length > 0 && chosenPlatforms.length > 0 && !('error' in scheduleTiming)
  const scheduleLabel =
    chosen.length === 0
      ? 'Schedule'
      : mode === 'quick' && quick === 'now'
        ? `Schedule now (${chosen.length})`
        : 'at' in scheduleTiming
          ? `Schedule · ${formatWhen(scheduleTiming.at)} (${chosen.length})`
          : `Schedule (${chosen.length})`

  return (
    <div className="mx-auto max-w-6xl px-6 py-6 pb-28">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Schedule</h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-[#9aa3b8]">
            Pick clips, where they go, and when. Connected accounts get real API posts while Clipora is open — now, or when a later time is due.
            {connectedCount > 0 ? ` ${connectedCount} account${connectedCount === 1 ? '' : 's'} connected.` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="h-10 rounded-lg border border-white/10 px-4 text-sm" disabled={delivering} onClick={() => void save('draft')}>
            Save draft
          </button>
          <button
            type="button"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white disabled:opacity-40"
            disabled={!scheduleReady || delivering}
            onClick={() => void save('queued')}
          >
            <Send className="size-3.5" />
            {delivering ? 'Opening…' : scheduleLabel}
          </button>
        </div>
      </div>
      {notice ? <p className="mt-4 rounded-xl border border-white/10 bg-[#121826] px-4 py-3 text-sm text-[#d5dbea]">{notice}</p> : null}

      {queueOpen ? (
        <Queue
          posts={posts}
          onClose={() => setQueueOpen(false)}
          onRemove={removePost}
          onOpenUpload={(post) => {
            void (async () => {
              setDelivering(true)
              try {
                await deliverSchedulePost(post)
                const latest = useCreatorStore.getState().posts.find((item) => item.id === post.id)
                setNotice(latest?.detail ?? (latest?.status === 'published' ? 'Posted to connected accounts.' : 'Post finished.'))
              } finally {
                setDelivering(false)
              }
            })()
          }}
          busy={delivering}
        />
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
              <p className="mt-1 text-xs leading-5 text-[#8b93a7]">
                Pick destinations, then authorize each account for posting. Clipora posts in the background while the app is open.
              </p>
              <ul className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {destinations.map((platform) => {
                  const on = chosenPlatforms.includes(platform.id)
                  const accountKey = accountPlatformFor(platform.id)
                  const account = accountKey ? connected.get(accountKey) : undefined
                  return (
                    <li key={platform.id} className={cn('flex flex-col gap-2.5 rounded-xl border bg-[#0f1420] p-3 transition duration-200', on ? 'border-primary/55 shadow-[0_0_0_1px_rgba(236,96,40,0.2)]' : 'border-white/10')}>
                      <button
                        type="button"
                        aria-pressed={on}
                        className="flex min-w-0 items-start gap-2.5 text-left"
                        onClick={() =>
                          setChosenPlatforms((current) =>
                            current.includes(platform.id) ? current.filter((id) => id !== platform.id) : [...current, platform.id],
                          )
                        }
                      >
                        <span className={cn('grid size-8 shrink-0 place-items-center rounded-full bg-white/6', on ? 'text-primary' : 'text-[#d5dbea]')}>
                          <PlatformMark id={platform.id} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-medium leading-5">{platform.name}</span>
                          <span className="mt-0.5 block truncate text-[10px] leading-4 text-[#9aa3b8]">
                            {account?.displayName ? account.displayName : `Around ${platform.window}`}
                          </span>
                        </span>
                      </button>
                      <div className="flex items-center gap-2">
                        <span className={cn('min-w-0 flex-1 truncate text-[10px] leading-4', account ? 'text-primary-secondary' : 'text-[#8b93a7]')}>
                          {account ? (account.canPublish ? 'Ready to post' : 'Reconnect to post') : 'Not connected'}
                        </span>
                        {accountKey ? (
                          account ? (
                            <button
                              type="button"
                              className="h-7 shrink-0 rounded-md border border-white/15 px-2.5 text-[11px] font-medium text-[#d5dbea] hover:bg-white/6 disabled:opacity-40"
                              disabled={disconnecting === accountKey}
                              onClick={(event) => {
                                event.stopPropagation()
                                void disconnectAccount(accountKey)
                              }}
                            >
                              {disconnecting === accountKey ? 'Removing…' : 'Disconnect'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="h-7 shrink-0 rounded-md border border-primary/45 bg-primary/15 px-2.5 text-[11px] font-medium text-primary hover:bg-primary/25"
                              onClick={(event) => {
                                event.stopPropagation()
                                setConnectPlatform(accountKey)
                              }}
                            >
                              Connect
                            </button>
                          )
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>

            <section className="rounded-2xl border border-white/8 bg-[#121826] p-4">
              <h2 className="text-sm font-semibold">When</h2>
              <p className="mt-1 text-xs leading-5 text-[#8b93a7]">
                Right away opens the upload page now. Later times wait here, then open upload when due. You finish the post in the browser.
              </p>
              <div className="mt-3 flex flex-wrap gap-2 text-sm" role="tablist" aria-label="When to schedule">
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
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
                  <SlotButton active={quick === 'now'} icon={<Zap className="size-3.5" />} title="Right away" detail="Queue now" onClick={() => setQuick('now')} />
                  <SlotButton active={quick === 'hour'} icon={<Clock className="size-3.5" />} title="In an hour" detail={formatWhen(hour.at)} onClick={() => setQuick('hour')} />
                  <SlotButton active={quick === 'today'} icon={<Calendar className="size-3.5" />} title={today.shifted ? 'Tomorrow' : 'Today'} detail="7:00 PM" onClick={() => setQuick('today')} />
                  <SlotButton active={quick === 'tomorrow'} icon={<Calendar className="size-3.5" />} title="Tomorrow" detail="9:00 AM" onClick={() => setQuick('tomorrow')} />
                  <SlotButton active={quick === 'week'} icon={<Calendar className="size-3.5" />} title="Next week" detail={formatWhen(week.at)} onClick={() => setQuick('week')} />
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

          </div>
        </div>
      )}

      {!queueOpen ? (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-[#0b0f18]/95 px-4 py-3 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <p className="max-w-xl text-xs leading-5 text-[#9aa3b8]">
              {chosen.length === 0
                ? 'Pick at least one clip, then Schedule.'
                : chosenPlatforms.length === 0
                  ? 'Choose where it goes, then Schedule.'
                  : 'at' in scheduleTiming
                    ? mode === 'quick' && quick === 'now'
                      ? `${chosen.length} cut${chosen.length === 1 ? '' : 's'} · opens upload now. You finish the post in the browser.`
                      : `${chosen.length} cut${chosen.length === 1 ? '' : 's'} · ${formatWhen(scheduleTiming.at)}. Waits on this Mac, then opens upload.`
                    : 'Choose a valid time, then Schedule.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="h-10 rounded-lg border border-white/10 px-3 text-sm" onClick={() => setQueueOpen(true)}>
                See queue ({posts.length})
              </button>
              <button
                type="button"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white disabled:opacity-40"
                disabled={!scheduleReady || delivering}
                onClick={() => void save('queued')}
              >
                <Send className="size-3.5" />
                {delivering ? 'Posting…' : scheduleLabel}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {connectPlatform ? (
        <ConnectAccountModal
          platform={connectPlatform}
          onClose={() => setConnectPlatform(null)}
          onConnected={(displayName) => {
            void queryClient.invalidateQueries({ queryKey: ['social-accounts'] })
            setChosenPlatforms((current) => {
              const extras: CreatorDestinationId[] =
                connectPlatform === 'youtube'
                  ? current.includes('youtube') || current.includes('shorts')
                    ? []
                    : ['youtube']
                  : current.includes(connectPlatform)
                    ? []
                    : [connectPlatform]
              return extras.length ? [...current, ...extras] : current
            })
            setNotice(`${displayName} is connected. Clipora can post to it while the app is open.`)
          }}
        />
      ) : null}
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
    <button
      type="button"
      className={cn(
        'flex min-h-[5.5rem] flex-col rounded-xl border bg-[#0f1420] p-2.5 text-left transition duration-200',
        active ? 'border-primary/55 shadow-[0_0_0_1px_rgba(236,96,40,0.2)]' : 'border-white/10 hover:border-white/20',
      )}
      onClick={onClick}
    >
      <span className={cn('grid size-7 place-items-center rounded-full bg-white/6', active ? 'text-primary' : 'text-[#c5ccda]')}>{icon}</span>
      <span className="mt-2 text-[12px] font-medium leading-4 text-white">{title}</span>
      <span className="mt-auto pt-1 text-[10px] leading-4 text-[#9aa3b8]">{detail}</span>
    </button>
  )
}

function Queue({
  posts,
  onClose,
  onRemove,
  onOpenUpload,
  busy,
}: {
  posts: CreatorPost[]
  onClose: () => void
  onRemove: (id: string) => void
  onOpenUpload: (post: CreatorPost) => void
  busy: boolean
}): ReactElement {
  return (
    <section className="mt-5 rounded-2xl border border-white/8 bg-[#121826] p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Scheduled on this Mac</h2>
        <button type="button" className="text-xs text-[#9aa3b8] hover:text-white" onClick={onClose}>
          Back to schedule
        </button>
      </div>
      <p className="mt-2 text-xs leading-5 text-[#8b93a7]">
        Due items post to connected accounts while Clipora is open. Keep the app running through scheduled times.
      </p>
      {posts.length === 0 ? (
        <p className="mt-6 text-sm text-[#9aa3b8]">Nothing is scheduled yet. Pick clips, where they go, and when, then tap Schedule.</p>
      ) : (
        <ul className="mt-3 grid gap-2">
          {posts.map((post) => (
            <li key={post.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-white/8 px-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{post.clipTitles.join(', ')}</p>
                <p className="mt-1 text-xs text-[#9aa3b8]">
                  {statusLabel(post)} · {post.whenLabel} · {post.platforms.join(', ') || 'No platform'}
                  {post.repeat !== 'none' ? ` · ${post.repeat}` : ''}
                </p>
                <p className="mt-1 text-xs leading-5 text-[#8b93a7]">{post.detail}</p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {post.kind === 'queued' ? (
                  <button
                    type="button"
                    className="h-8 rounded-md border border-primary/45 bg-primary/15 px-2.5 text-[11px] font-medium text-white disabled:opacity-40"
                    disabled={busy}
                    onClick={() => onOpenUpload(post)}
                  >
                    {post.status === 'published'
                      ? 'Post again'
                      : post.status === 'failed'
                        ? 'Retry post'
                        : post.status === 'waiting'
                          ? 'Post now'
                          : 'Post now'}
                  </button>
                ) : null}
                <button type="button" className="h-8 rounded-md border border-white/15 px-2.5 text-[11px] text-[#c5ccda]" onClick={() => onRemove(post.id)}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function statusLabel(post: CreatorPost): string {
  if (post.kind === 'draft') return 'Draft'
  if (post.status === 'waiting') return 'Waiting'
  if (post.status === 'ready') return 'Posting'
  if (post.status === 'published') return 'Posted'
  if (post.status === 'opened') return 'Upload opened'
  if (post.status === 'failed') return 'Failed'
  return 'Queued'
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
