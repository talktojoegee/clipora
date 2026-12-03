const units = ['B', 'KB', 'MB', 'GB', 'TB'] as const

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—'

  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }

  const label = units[unit] ?? 'B'
  const rounded = unit === 0 ? value.toFixed(0) : value.toFixed(2)
  return `${Number(rounded)} ${label}`
}
