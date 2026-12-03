import { useEffect, useState, type ReactElement } from 'react'
import { EditorRail, ToolDrawer } from '@renderer/components/editor/EditorRail'
import { EditorTopBar } from '@renderer/components/editor/EditorTopBar'
import { Timeline } from '@renderer/components/editor/Timeline'
import { TranscriptPanel } from '@renderer/components/editor/TranscriptPanel'
import { VideoStage } from '@renderer/components/editor/VideoStage'
import { clipAt } from '@renderer/data/timeline-edits'
import { unwrap } from '@renderer/services/desktop'
import { pausePreview, playPreview } from '@renderer/services/preview-playback'
import { useEditorStore } from '@renderer/stores/editor-store'

export function EditorPage(): ReactElement {
  const playing = useEditorStore((state) => state.playing)
  const pictureIsVideo = useEditorStore((state) => {
    if (!state.mediaReady) return false
    return clipAt(state.clips, 'video', state.currentTimeMs)?.kind === 'video'
  })
  const togglePlay = useEditorStore((state) => state.togglePlay)
  const undo = useEditorStore((state) => state.undo)
  const redo = useEditorStore((state) => state.redo)
  const [insetTop, setInsetTop] = useState(16)

  useEffect(() => {
    const desktop = window.clipora
    if (!desktop) return
    void (async () => {
      const info = await unwrap(await desktop.app.getInfo())
      setInsetTop(info.chromeInsets.contentInsetTop)
    })()
  }, [])

  useEffect(() => {
    // VideoStage owns the playhead while a picture video is live. This loop only covers still/gap/music ranges.
    if (!playing || pictureIsVideo) return
    let last = performance.now()
    let frame = 0
    const loop = (now: number) => {
      // Cap the step so a background pause cannot leap the playhead when the window returns.
      const elapsed = Math.min(250, Math.max(0, now - last))
      last = now
      useEditorStore.getState().advance(elapsed)
      frame = requestAnimationFrame(loop)
    }
    const onForeground = (): void => {
      if (!document.hidden) last = performance.now()
    }
    document.addEventListener('visibilitychange', onForeground)
    window.addEventListener('focus', onForeground)
    frame = requestAnimationFrame(loop)
    return () => {
      document.removeEventListener('visibilitychange', onForeground)
      window.removeEventListener('focus', onForeground)
      cancelAnimationFrame(frame)
    }
  }, [pictureIsVideo, playing])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (event.code === 'Space') {
        event.preventDefault()
        if (useEditorStore.getState().playing) pausePreview()
        else playPreview()
        togglePlay()
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [redo, togglePlay, undo])

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#07070b] text-[#f5f5fa] select-none">
      <EditorTopBar insetTop={insetTop} />
      <div className="flex min-h-0 flex-1">
        <TranscriptPanel />
        <VideoStage />
        <ToolDrawer />
        <EditorRail />
      </div>
      <Timeline />
    </div>
  )
}
