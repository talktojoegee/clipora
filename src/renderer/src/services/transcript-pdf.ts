import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import type { BrandKit } from '@renderer/stores/brand-store'
import type { CutJob } from '@renderer/services/cuts-api'
import { formatStamp } from '@renderer/lib/time'
import { unwrap } from '@renderer/services/desktop'

function hexColor(value: string): { r: number; g: number; b: number } {
  const match = /^#([0-9a-fA-F]{6})$/.exec(value)
  if (!match?.[1]) return { r: 0.925, g: 0.376, b: 0.157 }
  const n = Number.parseInt(match[1], 16)
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 }
}

async function embedLogo(pdf: PDFDocument, dataUrl: string) {
  const comma = dataUrl.indexOf(',')
  if (comma < 0) return null
  const header = dataUrl.slice(0, comma)
  const bytes = Uint8Array.from(atob(dataUrl.slice(comma + 1)), (char) => char.charCodeAt(0))
  try {
    if (header.includes('image/png')) return await pdf.embedPng(bytes)
    if (header.includes('image/jpeg') || header.includes('image/jpg')) return await pdf.embedJpg(bytes)
  } catch {
    return null
  }
  return null
}

function wrap(text: string, width: number, measure: (line: string) => number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean)
  if (words.length === 0) return []
  const lines: string[] = []
  let current = words[0] ?? ''
  for (const word of words.slice(1)) {
    const next = `${current} ${word}`
    if (measure(next) <= width) current = next
    else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines
}

export async function buildTranscriptPdf(job: CutJob, brand: BrandKit): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  const regular = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const accent = hexColor(brand.primaryColor || '#EC6028')
  const logo = brand.primaryLogo ? await embedLogo(pdf, brand.primaryLogo) : null
  const brandName = brand.name.trim() || 'Clipora'
  const margin = 48
  const pageWidth = 612
  const pageHeight = 792
  const contentWidth = pageWidth - margin * 2
  let page = pdf.addPage([pageWidth, pageHeight])
  let y = pageHeight - margin

  const ensure = (need: number): void => {
    if (y - need >= margin) return
    page = pdf.addPage([pageWidth, pageHeight])
    y = pageHeight - margin
  }

  if (logo) {
    const maxH = 42
    const scale = Math.min(1, maxH / logo.height, 160 / logo.width)
    const width = logo.width * scale
    const height = logo.height * scale
    page.drawImage(logo, { x: margin, y: y - height, width, height })
    y -= height + 10
  }

  page.drawText(brandName, { x: margin, y: y - 18, size: 18, font: bold, color: rgb(accent.r, accent.g, accent.b) })
  y -= 28
  page.drawText('Transcript', { x: margin, y: y - 14, size: 14, font: bold, color: rgb(0.1, 0.12, 0.16) })
  y -= 22
  page.drawText(job.sourceName.slice(0, 90), { x: margin, y: y - 12, size: 11, font: regular, color: rgb(0.25, 0.28, 0.34) })
  y -= 18
  page.drawText(new Date(job.createdAt).toLocaleString(), { x: margin, y: y - 11, size: 10, font: regular, color: rgb(0.45, 0.48, 0.55) })
  y -= 24
  page.drawLine({
    start: { x: margin, y },
    end: { x: pageWidth - margin, y },
    thickness: 1,
    color: rgb(0.85, 0.86, 0.9),
  })
  y -= 20

  const written = job.clips.filter((clip) => clip.transcript.trim())
  if (written.length === 0) {
    ensure(20)
    page.drawText('No transcript lines were returned for this batch.', {
      x: margin,
      y: y - 12,
      size: 11,
      font: regular,
      color: rgb(0.35, 0.38, 0.45),
    })
  }

  for (const [index, clip] of written.entries()) {
    ensure(60)
    page.drawText(`${index + 1}. ${clip.title.slice(0, 70)}`, {
      x: margin,
      y: y - 13,
      size: 12,
      font: bold,
      color: rgb(0.1, 0.12, 0.16),
    })
    y -= 18
    page.drawText(`${formatStamp(clip.startMs)} – ${formatStamp(clip.endMs)}`, {
      x: margin,
      y: y - 11,
      size: 10,
      font: regular,
      color: rgb(accent.r, accent.g, accent.b),
    })
    y -= 18
    const lines = wrap(clip.transcript, contentWidth, (line) => regular.widthOfTextAtSize(line, 11))
    for (const line of lines) {
      ensure(16)
      page.drawText(line, { x: margin, y: y - 12, size: 11, font: regular, color: rgb(0.18, 0.2, 0.25) })
      y -= 15
    }
    y -= 12
  }

  return pdf.save()
}

export async function exportTranscriptPdf(job: CutJob, brand: BrandKit): Promise<{ status: 'saved' | 'canceled'; location?: string }> {
  const bytes = await buildTranscriptPdf(job, brand)
  const desktop = window.clipora
  const name = `${job.sourceName.replace(/[\\/:*?"<>|]/g, ' ').slice(0, 60) || 'Transcript'}.pdf`
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  const dataBase64 = btoa(binary)
  if (desktop?.media.saveBytes) {
    const saved = await unwrap(await desktop.media.saveBytes({ suggestedName: name, dataBase64 }))
    return saved.path ? { status: 'saved', location: saved.path } : { status: 'canceled' }
  }
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
  return { status: 'saved', location: name }
}
