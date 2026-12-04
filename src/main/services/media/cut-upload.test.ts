import { describe, expect, it } from 'vitest'
import { needsCutUploadConvert } from './save-export'

describe('needsCutUploadConvert', () => {
  it('passes through formats the cut service accepts', () => {
    expect(needsCutUploadConvert('/talks/sermon.mp4')).toBe(false)
    expect(needsCutUploadConvert('/talks/sermon.MOV')).toBe(false)
    expect(needsCutUploadConvert('/talks/sermon.webm')).toBe(false)
  })

  it('flags mkv and other containers for conversion', () => {
    expect(needsCutUploadConvert('/talks/sermon.mkv')).toBe(true)
    expect(needsCutUploadConvert('/talks/sermon.avi')).toBe(true)
    expect(needsCutUploadConvert('/talks/sermon.m4v')).toBe(true)
  })
})
