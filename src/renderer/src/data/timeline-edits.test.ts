import { describe, expect, it } from 'vitest'
import { appendMedia, clampPlayhead, clipAt, clipAtOrHeld, cutBefore, detachAudio, insertMedia, moveGroup, placeRange, removeGroup, sequenceEnd, splitAt, trimGroup } from './timeline-edits'

const asset = { assetId: 'a', name: 'clip.mp4', url: 'clipora-media://a/video', durationMs: 10_000, peaks: [0.2, 0.8] }

describe('timeline edits', () => {
  it('places one range from the middle of a source', () => {
    const clips = placeRange({ ...asset, sourceStartMs: 4_000, durationMs: 3_000 })
    expect(clips).toHaveLength(2)
    expect(clips.every((clip) => clip.timelineStartMs === 0 && clip.sourceStartMs === 4_000 && clip.durationMs === 3_000)).toBe(true)
  })

  it('places picture and sound together, then appends the next video after them', () => {
    const first = appendMedia([], asset)
    expect(first.map((clip) => clip.track)).toEqual(['video', 'audio'])
    expect(sequenceEnd(first)).toBe(10_000)
    const second = appendMedia(first, { ...asset, assetId: 'b', durationMs: 4_000 })
    expect(second.filter((clip) => clip.assetId === 'b').every((clip) => clip.timelineStartMs === 10_000)).toBe(true)
  })

  it('splits both tracks and ripples the gap closed when the first section is removed', () => {
    const clips = appendMedia(appendMedia([], asset), { ...asset, assetId: 'b', durationMs: 4_000 })
    const split = splitAt(clips, 4_000)
    expect(split).toHaveLength(6)
    const firstGroup = split.find((clip) => clip.track === 'video' && clip.timelineStartMs === 0)?.groupId ?? ''
    const removed = removeGroup(split, firstGroup)
    expect(sequenceEnd(removed)).toBe(10_000)
    expect(removed.some((clip) => clip.timelineStartMs === 0)).toBe(true)
  })

  it('cuts out the part before the playhead and closes the gap', () => {
    const clips = appendMedia(appendMedia([], asset), { ...asset, assetId: 'b', durationMs: 4_000 })
    const groupId = clips[0]?.groupId ?? ''
    const cut = cutBefore(clips, groupId, 2_500)
    const head = cut.filter((clip) => clip.groupId === groupId)
    expect(head.every((clip) => clip.timelineStartMs === 0 && clip.durationMs === 7_500 && clip.sourceStartMs === 2_500)).toBe(true)
    expect(cut.filter((clip) => clip.assetId === 'b').every((clip) => clip.timelineStartMs === 7_500)).toBe(true)
    expect(sequenceEnd(cut)).toBe(11_500)
  })

  it('trims the end and pulls the next clip forward', () => {
    const clips = appendMedia(appendMedia([], asset), { ...asset, assetId: 'b', durationMs: 4_000 })
    const groupId = clips[0]?.groupId ?? ''
    const trimmed = trimGroup(clips, groupId, 'end', 6_000)
    expect(trimmed.filter((clip) => clip.groupId === groupId).every((clip) => clip.durationMs === 6_000 && clip.sourceStartMs === 0)).toBe(true)
    expect(trimmed.filter((clip) => clip.assetId === 'b').every((clip) => clip.timelineStartMs === 6_000)).toBe(true)
    expect(sequenceEnd(trimmed)).toBe(10_000)
  })

  it('drops a video where the lane is free and keeps the clips already there', () => {
    const existing = appendMedia([], asset)
    const inserted = insertMedia(existing, { ...asset, assetId: 'b', durationMs: 4_000, posterUrl: null, kind: 'video' }, 12_000)
    const added = inserted.filter((clip) => clip.assetId === 'b')
    expect(added.map((clip) => clip.track)).toEqual(['video', 'audio'])
    expect(added.every((clip) => clip.timelineStartMs === 12_000)).toBe(true)
    expect(existing.every((clip) => inserted.find((next) => next.id === clip.id)?.timelineStartMs === clip.timelineStartMs)).toBe(true)
  })

  it('places an image on its own lane without bumping the picture', () => {
    const existing = appendMedia([], asset)
    const inserted = insertMedia(existing, { ...asset, assetId: 'still', durationMs: 5_000, posterUrl: 'still.png', kind: 'image' }, 2_000)
    const still = inserted.filter((clip) => clip.assetId === 'still')
    expect(still.map((clip) => clip.track)).toEqual(['image'])
    expect(still[0]?.timelineStartMs).toBe(2_000)
    expect(inserted.find((clip) => clip.assetId === 'a' && clip.track === 'video')?.timelineStartMs).toBe(0)
  })

  it('lets an image hold grow without pushing the picture lane', () => {
    const picture = appendMedia([], asset)
    const withStill = insertMedia(picture, { ...asset, assetId: 'still', durationMs: 5_000, posterUrl: null, kind: 'image' }, 0)
    const groupId = withStill.find((clip) => clip.assetId === 'still')?.groupId ?? ''
    const extended = trimGroup(withStill, groupId, 'end', 8_000)
    expect(extended.find((clip) => clip.assetId === 'still')?.durationMs).toBe(8_000)
    expect(extended.find((clip) => clip.assetId === 'a' && clip.track === 'video')?.timelineStartMs).toBe(0)
  })

  it('separates the sound so a later trim leaves the picture where it is', () => {
    const clips = appendMedia(appendMedia([], asset), { ...asset, assetId: 'b', durationMs: 4_000 })
    const groupId = clips[0]?.groupId ?? ''
    const detached = detachAudio(clips, groupId)
    const soundId = detached?.audioGroupId ?? ''
    expect(detached?.clips.find((clip) => clip.groupId === soundId)?.track).toBe('audio')
    expect(detached?.clips.find((clip) => clip.groupId === groupId)?.track).toBe('video')
    const trimmed = trimGroup(detached?.clips ?? [], soundId, 'end', 4_000)
    expect(trimmed.find((clip) => clip.groupId === soundId)?.durationMs).toBe(4_000)
    expect(trimmed.find((clip) => clip.groupId === groupId)?.durationMs).toBe(10_000)
    expect(trimmed.filter((clip) => clip.assetId === 'b').every((clip) => clip.timelineStartMs === 10_000)).toBe(true)
    const removed = removeGroup(detached?.clips ?? [], soundId)
    expect(removed.some((clip) => clip.track === 'audio' && clip.assetId === 'a')).toBe(false)
    expect(removed.find((clip) => clip.groupId === groupId && clip.track === 'video')?.timelineStartMs).toBe(0)
    expect(detachAudio(detached?.clips ?? [], groupId)).toBeNull()
  })

  it('places an mp3 on the music lane under a picture without moving that picture', () => {
    const picture = appendMedia([], asset)
    const withSong = insertMedia(picture, { ...asset, assetId: 'song', name: 'bed.mp3', durationMs: 8_000, posterUrl: null, kind: 'audio' }, 1_000)
    const song = withSong.filter((clip) => clip.assetId === 'song')
    expect(song.map((clip) => clip.track)).toEqual(['music'])
    expect(song[0]?.timelineStartMs).toBe(1_000)
    expect(song[0]?.volume).toBe(0.32)
    expect(withSong.find((clip) => clip.assetId === 'a' && clip.track === 'video')?.timelineStartMs).toBe(0)
    const second = insertMedia(withSong, { ...asset, assetId: 'next', name: 'next.mp3', durationMs: 4_000, posterUrl: null, kind: 'audio' }, 2_000)
    expect(second.find((clip) => clip.assetId === 'next')?.timelineStartMs).toBe(9_000)
  })

  it('keeps the playhead inside the picture after a longer song ends the program', () => {
    const picture = appendMedia([], asset)
    const withSong = insertMedia(picture, { ...asset, assetId: 'song', name: 'bed.mp3', durationMs: 20_000, posterUrl: null, kind: 'audio' }, 0)
    expect(sequenceEnd(withSong)).toBe(20_000)
    expect(clipAt(withSong, 'video', 10_000)).toBeUndefined()
    expect(clampPlayhead(10_000, sequenceEnd(picture))).toBe(9_999)
    expect(clipAt(picture, 'video', clampPlayhead(10_000, sequenceEnd(picture)))?.track).toBe('video')
    expect(clipAtOrHeld(withSong, 'video', 15_000)?.assetId).toBe('a')
  })

  it('moves music under a picture without shifting the picture', () => {
    const picture = appendMedia([], asset)
    const withSong = insertMedia(picture, { ...asset, assetId: 'song', name: 'bed.mp3', durationMs: 4_000, posterUrl: null, kind: 'audio' }, 0)
    const songId = withSong.find((clip) => clip.assetId === 'song')?.groupId ?? ''
    const moved = moveGroup(withSong, songId, 3_000)
    expect(moved.find((clip) => clip.assetId === 'song')?.timelineStartMs).toBe(3_000)
    expect(moved.find((clip) => clip.assetId === 'a' && clip.track === 'video')?.timelineStartMs).toBe(0)
  })

  it('moves an image past another image when the drop would collide', () => {
    const first = insertMedia([], { ...asset, assetId: 'still', durationMs: 5_000, posterUrl: null, kind: 'image' }, 0)
    const both = insertMedia(first, { ...asset, assetId: 'later', durationMs: 5_000, posterUrl: null, kind: 'image' }, 5_000)
    const laterId = both.find((clip) => clip.assetId === 'later')?.groupId ?? ''
    const moved = moveGroup(both, laterId, 1_000)
    expect(moved.find((clip) => clip.assetId === 'later')?.timelineStartMs).toBe(5_000)
    expect(moved.find((clip) => clip.assetId === 'still')?.timelineStartMs).toBe(0)
    expect(moved.find((clip) => clip.assetId === 'still')?.track).toBe('image')
  })
})