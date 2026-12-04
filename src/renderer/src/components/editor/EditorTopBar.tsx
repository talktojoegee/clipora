import {
  ChevronLeft,
  ChevronRight,
  Coins,
  Heart,
  Redo2,
  Save,
  Smartphone,
  Sparkles,
  Undo2,
} from 'lucide-react'
import { useEffect, useState, type ReactElement } from 'react'
import { ShareModal } from '@renderer/components/editor/ShareModal'
import { useCloseOnOutside } from '@renderer/components/use-close-on-outside'
import { Link, useNavigate } from 'react-router-dom'
import { accountRequest } from '@renderer/services/account-api'
import { saveCurrentProjectSession } from '@renderer/services/project-session'
import { useAccountStore } from '@renderer/stores/account-store'
import { tabLabel, useTabHistory } from '@renderer/stores/tab-history'
import type { AspectRatio } from '@renderer/data/sample-project'
import { sequenceEnd } from '@renderer/data/timeline-edits'
import { formatClock } from '@renderer/lib/time'
import { cn } from '@renderer/lib/utils'
import { useEditorStore, revealAspectMenu, concealAspectMenu } from '@renderer/stores/editor-store'
import { useMineStore } from '@renderer/stores/mine-store'

const frames = [
  { id: '16:9', label: 'Horizontal' },
  { id: '9:16', label: 'Vertical' },
  { id: '1:1', label: 'Square' },
] as const

export function EditorTopBar({ insetTop }: { insetTop: number }): ReactElement {
  const aspect = useEditorStore((state) => state.aspect)
  const aspectMenuOpen = useEditorStore((state) => state.aspectMenuOpen)
  const undo = useEditorStore((state) => state.undo)
  const redo = useEditorStore((state) => state.redo)
  const past = useEditorStore((state) => state.past.length)
  const pause = useEditorStore((state) => state.pause)
  const future = useEditorStore((state) => state.future.length)
  const followCaptions = useEditorStore((state) => state.followCaptions)
  const setFollowCaptions = useEditorStore((state) => state.setFollowCaptions)
  const removeGaps = useEditorStore((state) => state.removeGaps)
  const setAspect = useEditorStore((state) => state.setAspect)
  const clips = useEditorStore((state) => state.clips)
  const mediaReady = useEditorStore((state) => state.mediaReady)
  const selectedGroupId = useEditorStore((state) => state.selectedGroupId)
  const selected = clips.find((clip) => clip.track === 'video' && clip.groupId === selectedGroupId) ?? clips.find((clip) => clip.track === 'video')
  const title = mediaReady ? selected?.name ?? 'Untitled video' : null
  const [magicOpen, setMagicOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [feedbackNote, setFeedbackNote] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveNote, setSaveNote] = useState<string | null>(null)
  const feedbackRoot = useCloseOnOutside(feedbackNote != null, () => setFeedbackNote(null))
  const magicRoot = useCloseOnOutside(magicOpen, () => setMagicOpen(false))
  const projectId = useEditorStore((state) => state.projectId)
  const token = useAccountStore((state) => state.token)
  const accountCredits = useAccountStore((state) => state.profile?.creditBalance ?? null)
  const macCredits = useMineStore((state) => state.credits)
  const balance = token && accountCredits != null ? accountCredits : macCredits
  const balanceLabel = token ? `${balance} account credits` : `${balance} credits on this Mac`

  useEffect(() => {
    let live = true
    const { token: session, profile, setProfile } = useAccountStore.getState()
    if (!session || !profile) return
    void accountRequest<{ balance: number }>('/api/me/credits')
      .then((data) => {
        if (!live || typeof data.balance !== 'number') return
        const current = useAccountStore.getState().profile
        if (current) setProfile({ ...current, creditBalance: data.balance })
      })
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [])

  const aspectRoot = useCloseOnOutside(aspectMenuOpen, () => useEditorStore.getState().setAspectMenuOpen(false))
  const navigate = useNavigate()
  const previous = useTabHistory((state) => state.stack.at(-2) ?? null)

  function openCredits(): void {
    pause()
    navigate('/account?section=credits')
  }

  async function saveProject(): Promise<void> {
    if (saving) return
    pause()
    setMagicOpen(false)
    setShareOpen(false)
    setSaveNote(null)
    setSaving(true)
    try {
      const document = await saveCurrentProjectSession()
      setSaveNote(`Saved “${document.projectName}” on this Mac. Open it anytime from Projects.`)
    } catch (cause) {
      setSaveNote(cause instanceof Error ? cause.message : 'This project could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <header
      className="drag-region relative z-30 flex flex-col gap-2 border-b border-white/6 bg-[#07070b] px-4 pb-2"
      style={{ paddingTop: insetTop }}
    >
      <div className="no-drag flex min-w-0 items-center gap-2 pl-16">
        <button
          type="button"
          disabled={previous == null}
          aria-label={previous ? `Back to ${tabLabel(previous)}` : 'Back'}
          className="grid size-8 shrink-0 place-items-center rounded-full text-[#d5dbea] transition duration-200 enabled:hover:bg-white/6 disabled:cursor-default disabled:opacity-35"
          onClick={() => {
            pause()
            const target = useTabHistory.getState().pop()
            if (target) navigate(target)
          }}
        >
          <ChevronLeft className="size-4" />
        </button>
        <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1 text-sm">
          <Link to="/" className="shrink-0 rounded-full px-2 py-1 text-[#a3a3b5] transition duration-200 hover:bg-white/6 hover:text-white" onClick={pause}>Home</Link>
          <ChevronRight className="size-3.5 shrink-0 text-[#6f6f80]" />
          <span className={cn('shrink-0', title ? 'text-[#a3a3b5]' : 'font-medium')}>Studio</span>
          {title ? (
            <>
              <ChevronRight className="size-3.5 shrink-0 text-[#6f6f80]" />
              <span className="truncate font-medium">{title}</span>
              <span className="shrink-0 text-xs text-[#a3a3b5]">{formatClock(sequenceEnd(clips))}</span>
            </>
          ) : null}
        </nav>
        <div className="flex shrink-0 items-center gap-1">
          <button type="button" className="rounded-md p-1.5 text-[#c8c8d4] enabled:hover:bg-white/6 disabled:opacity-30" aria-label="Undo" disabled={past === 0} onClick={undo}>
            <Undo2 className="size-4" />
          </button>
          <button type="button" className="rounded-md p-1.5 text-[#c8c8d4] enabled:hover:bg-white/6 disabled:opacity-30" aria-label="Redo" disabled={future === 0} onClick={redo}>
            <Redo2 className="size-4" />
          </button>
          <button
            type="button"
            className="flex h-8 items-center gap-1 rounded-full bg-[#14141c] px-3 text-sm font-semibold text-primary"
            aria-label={balanceLabel}
            onClick={openCredits}
          >
            <Coins className="size-3.5" />
            {balance}
          </button>
          <button
            type="button"
            className="h-8 rounded-full border border-primary/50 bg-primary/15 px-3 text-xs font-medium text-white transition duration-200 hover:bg-primary/25"
            onClick={openCredits}
          >
            Top up
          </button>
          <div ref={feedbackRoot} className="relative">
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[13px] text-[#c8c8d4] hover:bg-white/6"
              onClick={() => setFeedbackNote((note) => (note ? null : 'Saved on this machine. Nothing is sent.'))}
            >
              <Heart className="size-3.5" />
              Feedback
            </button>
            {feedbackNote ? (
              <p className="absolute top-10 right-0 w-56 rounded-xl border border-white/10 bg-[#16161e] p-3 text-xs leading-5 text-[#d5d5e2] shadow-2xl">
                {feedbackNote}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-[#14141c] px-3 text-[13px] font-medium text-white transition duration-200 hover:bg-white/8 disabled:opacity-40"
            disabled={saving}
            aria-label={projectId ? 'Save project' : 'Save as project'}
            onClick={() => {
              void saveProject()
            }}
          >
            <Save className="size-3.5" />
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button
            type="button"
            className="h-8 rounded-lg bg-primary px-4 text-[13px] font-medium text-white hover:bg-primary-secondary"
            onClick={() => {
              pause()
              setMagicOpen(false)
              setShareOpen(true)
            }}
          >
            Share
          </button>
        </div>
      </div>
      {saveNote ? (
        <p className="no-drag pl-16 text-xs text-[#c8c8d4]" role="status">
          {saveNote}
        </p>
      ) : null}

      <div className="no-drag flex items-center justify-center gap-2 whitespace-nowrap">
        <div className="flex rounded-full bg-[#14141c] p-0.5" role="group" aria-label="Frame">
          {frames.map((frame) => (
            <button
              key={frame.id}
              type="button"
              className={cn('h-7 rounded-full px-3 text-xs', aspect === frame.id ? 'bg-primary text-white' : 'text-[#c8c8d4] hover:text-white')}
              aria-pressed={aspect === frame.id}
              onClick={() => setAspect(frame.id)}
            >
              {frame.label}
            </button>
          ))}
        </div>
        <div ref={magicRoot} className="relative">
          <button
            type="button"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/10 bg-[#14141c] px-3 text-[13px]"
            aria-expanded={magicOpen}
            onClick={() => {
              setMagicOpen((open) => !open)
              setShareOpen(false)
            }}
          >
            <Sparkles className="size-3.5 text-[#c4b5fd]" />
            Magic Tools
          </button>
          {magicOpen ? (
            <div className="absolute top-10 right-0 w-64 rounded-xl border border-white/10 bg-[#16161e] p-1.5 shadow-2xl">
              <MenuButton
                label="Follow the spoken line"
                detail={followCaptions ? 'On' : 'Off'}
                onClick={() => setFollowCaptions(!followCaptions)}
              />
              <MenuButton label="Remove silence gaps" detail="Edit" onClick={removeGaps} />
              <MenuButton label="Reframe to 9:16" detail="Portrait" onClick={() => setAspect('9:16')} />
            </div>
          ) : null}
        </div>

        <div ref={aspectRoot} className="relative" onMouseEnter={revealAspectMenu} onMouseLeave={concealAspectMenu}>
          <button
            type="button"
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-white/10 bg-[#14141c] px-3 text-[13px]"
            aria-expanded={aspectMenuOpen}
            aria-label={`Aspect ratio ${aspect}`}
          >
            <Smartphone className="size-3.5" />
            {aspect}
          </button>
          {aspectMenuOpen ? <SizeMenu aspect={aspect} onSelect={setAspect} /> : null}
        </div>
      </div>
      {shareOpen ? <ShareModal onClose={() => setShareOpen(false)} /> : null}
    </header>
  )
}

const ratioCopy: Record<AspectRatio, { title: string; body: string }> = {
  '9:16': {
    title: 'Portrait',
    body: 'Great for Tiktok, Instagram Stories, Reels and Youtube Shorts.',
  },
  '1:1': {
    title: 'Square',
    body: 'Great for Instagram, Facebook and LinkedIn feeds.',
  },
  '16:9': {
    title: 'Landscape',
    body: 'Great for YouTube and webinar players.',
  },
}

function SizeMenu({ aspect, onSelect }: { aspect: AspectRatio; onSelect: (ratio: AspectRatio) => void }): ReactElement {
  return (
    <div className="absolute top-full right-0 z-40 mt-2 w-[248px] whitespace-normal rounded-2xl border border-white/10 bg-[#1c1c24] p-4 text-left shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
      <h2 className="text-[15px] font-medium">Size</h2>
      <div className="mt-4 flex items-end justify-between gap-3">
        <RatioChoice ratio="9:16" selected={aspect === '9:16'} onSelect={onSelect} />
        <RatioChoice ratio="1:1" selected={aspect === '1:1'} onSelect={onSelect} />
        <RatioChoice ratio="16:9" selected={aspect === '16:9'} onSelect={onSelect} />
      </div>
      <h3 className="mt-5 text-sm font-medium">{ratioCopy[aspect].title}</h3>
      <p className="mt-1 text-[13px] leading-5 text-[#b7b7c6]">{ratioCopy[aspect].body}</p>
      <div className="mt-4 flex gap-3 text-[#e7e7ef]" aria-hidden="true">
        <PlatformGlyph name="tiktok" />
        <PlatformGlyph name="instagram" />
        <PlatformGlyph name="facebook" />
        <PlatformGlyph name="youtube" />
      </div>
    </div>
  )
}

function RatioChoice({
  ratio,
  selected,
  onSelect,
}: {
  ratio: AspectRatio
  selected: boolean
  onSelect: (ratio: AspectRatio) => void
}): ReactElement {
  return (
    <button type="button" onClick={() => onSelect(ratio)} className="cursor-pointer" aria-pressed={selected}>
      <span
        className={cn(
          'grid place-items-center rounded-lg border text-[11px] font-medium leading-none',
          ratio === '9:16' && 'h-[52px] w-9',
          ratio === '1:1' && 'size-10',
          ratio === '16:9' && 'h-8 w-[52px]',
          selected ? 'border-transparent bg-[#6d4dff] text-white' : 'border-white/15 bg-white/5 text-[#d5d5e2]',
        )}
      >
        {ratio}
      </span>
    </button>
  )
}

function PlatformGlyph({ name }: { name: string }): ReactElement {
  return (
    <svg viewBox="0 0 24 24" className="size-4 fill-current">
      {name === 'youtube' ? (
        <path d="M23 12.2s0-3.2-.4-4.6c-.2-.9-.9-1.6-1.8-1.8C19.2 5.4 12 5.4 12 5.4s-7.2 0-8.8.4c-.9.2-1.6.9-1.8 1.8C1 9 1 12.2 1 12.2s0 3.2.4 4.6c.2.9.9 1.6 1.8 1.8 1.6.4 8.8.4 8.8.4s7.2 0 8.8-.4c.9-.2 1.6-.9 1.8-1.8.4-1.4.4-4.6.4-4.6zM9.8 15.5v-6.6l6.2 3.3-6.2 3.3z" />
      ) : name === 'facebook' ? (
        <path d="M14.5 8.5V6.8c0-.7.5-1 1.2-1H17V3h-2.2C12.2 3 11 4.4 11 6.6v1.9H9v2.8h2V21h3.5v-9.7h2.3l.4-2.8h-2.7z" />
      ) : name === 'instagram' ? (
        <path d="M12 7.4A4.6 4.6 0 1 0 12 16.6 4.6 4.6 0 0 0 12 7.4zm0 7.6a3 3 0 1 1 0-6 3 3 0 0 1 0 6zM17.4 6.8a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0zM12 4.2c1.5 0 1.7 0 2.3.1.6 0 1 .1 1.3.3.4.1.6.3.9.6.3.3.5.5.6.9.2.3.3.7.3 1.3.1.6.1.8.1 2.3s0 1.7-.1 2.3c0 .6-.1 1-.3 1.3-.1.4-.3.6-.6.9-.3.3-.5.5-.9.6-.3.2-.7.3-1.3.3-.6.1-.8.1-2.3.1s-1.7 0-2.3-.1c-.6 0-1-.1-1.3-.3-.4-.1-.6-.3-.9-.6-.3-.3-.5-.5-.6-.9-.2-.3-.3-.7-.3-1.3-.1-.6-.1-.8-.1-2.3s0-1.7.1-2.3c0-.6.1-1 .3-1.3.1-.4.3-.6.6-.9.3-.3.5-.5.9-.6.3-.2.7-.3 1.3-.3.6-.1.8-.1 2.3-.1zm0-1.6c-1.5 0-1.7 0-2.4.1-.6 0-1.1.1-1.5.3-.4.2-.8.4-1.1.7-.3.3-.5.7-.7 1.1-.2.4-.3.9-.3 1.5-.1.6-.1.8-.1 2.4s0 1.7.1 2.4c0 .6.1 1.1.3 1.5.2.4.4.8.7 1.1.3.3.7.5 1.1.7.4.2.9.3 1.5.3.6.1.8.1 2.4.1s1.7 0 2.4-.1c.6 0 1.1-.1 1.5-.3.4-.2.8-.4 1.1-.7.3-.3.5-.7.7-1.1.2-.4.3-.9.3-1.5.1-.6.1-.8.1-2.4s0-1.7-.1-2.4c0-.6-.1-1.1-.3-1.5-.2-.4-.4-.8-.7-1.1-.3-.3-.7-.5-1.1-.7-.4-.2-.9-.3-1.5-.3-.6-.1-.8-.1-2.4-.1z" />
      ) : (
        <path d="M14.7 3.2c.5 1.8 1.6 3.1 3.2 3.7v2.4c-1.1 0-2.2-.3-3.2-.9v6.8c0 3.3-2.5 5.8-5.7 5.8S3.3 18.5 3.3 15.2 5.8 9.4 9 9.4c.3 0 .7 0 1 .1v2.6c-.3-.1-.6-.2-1-.2-1.8 0-3.2 1.5-3.2 3.3s1.4 3.3 3.2 3.3 3.2-1.5 3.2-3.3V3.2h2.5z" />
      )}
    </svg>
  )
}

function MenuButton({ label, detail, onClick }: { label: string; detail: string; onClick: () => void }): ReactElement {
  return (
    <button type="button" className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm hover:bg-white/6" onClick={onClick}>
      <span>{label}</span>
      <span className="text-xs text-[#a3a3b5]">{detail}</span>
    </button>
  )
}
