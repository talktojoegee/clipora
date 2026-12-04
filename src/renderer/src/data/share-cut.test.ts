import { describe, expect, it } from 'vitest'
import type { EditClip } from '@renderer/data/timeline-edits'
import { downloadFileName, downloadPlan, mediaAssetId, shareResult } from './share-cut'

function clip(patch: Partial<EditClip> & Pick<EditClip, 'track' | 'kind' | 'name'>): EditClip {
  return {
    id: 'clip',
    groupId: 'group',
    assetId: 'asset',
    url: 'data:image/png;base64,aa',
    posterUrl: null,
    timelineStartMs: 0,
    sourceStartMs: 0,
    durationMs: 5_000,
    peaks: null,
    volume: 1,
    ...patch,
  }
}

describe('share cut', () => {
  it('keeps an unconnected network on this Mac', () => {
    expect(shareResult('TikTok')).toBe('TikTok is not connected. This cut stays on this Mac.')
    expect(shareResult('TikTok', true)).toContain('posting access is missing')
    expect(shareResult('TikTok', true, true)).toContain('connected for posting')
  })

  it('saves one picture and refuses a joined timeline', () => {
    const picture = clip({ track: 'image', kind: 'image', name: 'Morning.png' })
    const plan = downloadPlan([picture])
    expect(plan).toMatchObject({ kind: 'file', clip: picture })
    if (plan.kind === 'file') expect(plan.detail.toLowerCase()).toContain('burn')
    const video = clip({ track: 'video', kind: 'video', name: 'Talk.mp4', url: 'clipora-media://abc/video' })
    const videoPlan = downloadPlan([video])
    if (videoPlan.kind === 'file') expect(videoPlan.detail.toLowerCase()).toContain('brand')
    expect(downloadPlan([picture, clip({ track: 'image', kind: 'image', name: 'Second.png', timelineStartMs: 5_000 })]).kind).toBe('blocked')
    expect(downloadPlan([]).kind).toBe('blocked')
  })

  it('names a video export as an mp4', () => {
    expect(downloadFileName('Talk: one?.mov', 'video')).toBe('Talk one.mp4')
    expect(downloadFileName('Morning.png', 'image')).toBe('Morning.png')
  })

  it('reads a local media id', () => {
    expect(mediaAssetId('clipora-media://abc-1/video')).toBe('abc-1')
    expect(mediaAssetId('data:image/png;base64,aa')).toBeNull()
  })
})
