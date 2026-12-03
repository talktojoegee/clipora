import { describe, expect, it } from 'vitest'
import { composeArguments, safeDownloadName, trimArguments } from './save-export'

describe('save export', () => {
  it('keeps the file name inside one folder', () => {
    expect(safeDownloadName('../Morning?.png', 'png')).toBe('Morning.png')
    expect(safeDownloadName('   ', 'mp4')).toBe('Clipora cut.mp4')
  })

  it('asks ffmpeg for the timeline length', () => {
    expect(trimArguments('/in.mp4', '/out.mp4', 1500, 5000, 'copy')).toEqual([
      '-y',
      '-ss',
      '1.500',
      '-i',
      '/in.mp4',
      '-t',
      '5.000',
      '-c',
      'copy',
      '/out.mp4',
    ])
  })

  it('builds a compose graph with brand overlay and music bed', () => {
    const args = composeArguments({
      videoPath: '/in.mp4',
      outputPath: '/out.mp4',
      sourceStartMs: 1000,
      durationMs: 5000,
      width: 1080,
      height: 1920,
      muteDialogue: false,
      overlays: [{ path: '/brand.png', x: 40, y: 40, startMs: 0, endMs: 5000 }],
      music: { path: '/bed.mp3', delayMs: 0, sourceStartMs: 0, durationMs: 5000, volume: 0.32 },
    })
    const joined = args.join(' ')
    expect(args).toContain('/brand.png')
    expect(args).toContain('/bed.mp3')
    expect(joined).toContain('-loop 1')
    expect(joined).toContain('overlay=40:40')
    expect(joined).toContain('amix=inputs=2')
    expect(args.at(-1)).toBe('/out.mp4')
  })
})