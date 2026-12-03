import type { SpokenLine } from '@shared/schemas/ipc'
import type { TranscriptSegment } from '@renderer/data/sample-project'
import { captionDefaults } from '@renderer/data/type-style'
import { formatClock } from '@renderer/lib/time'

export function speechFromLines(lines: SpokenLine[]): TranscriptSegment[] {
  return lines
    .filter((line) => line.text.trim().length > 0 && line.endMs > line.startMs)
    .map((line) => ({
      id: `caption-${crypto.randomUUID()}`,
      timeLabel: formatClock(line.startMs),
      startMs: line.startMs,
      endMs: line.endMs,
      kind: 'speech',
      speaker: line.speaker || undefined,
      text: line.text.trim(),
      style: { ...captionDefaults },
    }))
}
