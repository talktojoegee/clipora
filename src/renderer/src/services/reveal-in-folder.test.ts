import { describe, expect, it } from 'vitest'
import { batchFolderPath, folderRevealLabel } from './reveal-in-folder'

describe('reveal in folder', () => {
  it('labels Finder on Mac and Explorer on Windows', () => {
    expect(folderRevealLabel('darwin')).toBe('Show in Finder')
    expect(folderRevealLabel('win32')).toBe('Show in Explorer')
    expect(folderRevealLabel('linux')).toBe('Show in folder')
  })

  it('picks a saved batch file for revealing', () => {
    expect(
      batchFolderPath({
        transcriptPath: '/tmp/transcript.txt',
        quotesPath: '/tmp/quotes.txt',
        summaryPath: null,
        clips: [],
      }),
    ).toBe('/tmp/transcript.txt')
    expect(
      batchFolderPath({
        transcriptPath: null,
        quotesPath: null,
        summaryPath: null,
        clips: [{ videoPath: '/tmp/clip.mp4', audioPath: null }],
      }),
    ).toBe('/tmp/clip.mp4')
  })
})
