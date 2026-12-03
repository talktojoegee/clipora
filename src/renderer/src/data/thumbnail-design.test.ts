import { describe, expect, it } from 'vitest'
import { suggestHeadlines, youtubeThumbnailUrl, youtubeVideoId } from './thumbnail-design'

describe('thumbnail headlines', () => {
  it('builds the same three headline shapes as the DaiStudio designer', () => {
    expect(suggestHeadlines('3 AI mistakes that are costing small businesses money in 2026')).toEqual([
      '3 AI MISTAKES',
      'STOP WASTING MONEY',
      'AI IN 2026',
    ])
  })

  it('reads a YouTube video id from a watch link', () => {
    expect(youtubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(youtubeVideoId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(youtubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(youtubeVideoId('not a link')).toBeNull()
    expect(youtubeThumbnailUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg')
  })
})
