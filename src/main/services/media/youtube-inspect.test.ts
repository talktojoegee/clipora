import { describe, expect, it } from 'vitest'
import { readWatchDetails, youtubeVideoId } from './youtube-inspect'

describe('youtube inspection', () => {
  it('reads a watch, short, and share link', () => {
    expect(youtubeVideoId('https://www.youtube.com/watch?v=h3bd6E45GQA&t=12s')).toBe('h3bd6E45GQA')
    expect(youtubeVideoId('https://youtu.be/h3bd6E45GQA')).toBe('h3bd6E45GQA')
    expect(youtubeVideoId('https://www.youtube.com/shorts/h3bd6E45GQA')).toBe('h3bd6E45GQA')
    expect(youtubeVideoId('https://example.com/watch?v=h3bd6E45GQA')).toBeNull()
  })

  it('reads length and whether captions are listed', () => {
    const html = '{"videoDetails":{"videoId":"h3bd6E45GQA","title":"Sunday message","lengthSeconds":"5580","captionTracks":[{"languageCode":"en"}]}}'
    expect(readWatchDetails(html)).toEqual({
      durationMs: 5_580_000,
      captions: true,
      title: 'Sunday message',
    })
    expect(readWatchDetails('{"lengthSeconds":"90"}').captions).toBe(false)
    expect(readWatchDetails('<html>consent</html>').durationMs).toBeNull()
    const escaped = String.raw`{\"videoDetails\":{\"videoId\":\"GBAdSGoHRhY\",\"title\":\"Viral Minner Complete Tutorial\",\"lengthSeconds\":\"1601\",\"captionTracks\":[`
    expect(readWatchDetails(escaped)).toMatchObject({
      durationMs: 1_601_000,
      captions: true,
      title: 'Viral Minner Complete Tutorial',
    })
  })
})
