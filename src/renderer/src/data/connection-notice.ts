export type ConnectionPhase = 'idle' | 'offline' | 'online' | 'leaving'

export function nextConnectionPhase(phase: ConnectionPhase, event: 'offline' | 'online' | 'dismiss' | 'gone'): ConnectionPhase {
  if (event === 'offline') return 'offline'
  if (event === 'online') return phase === 'idle' ? 'idle' : 'online'
  if (event === 'dismiss') return phase === 'online' ? 'leaving' : phase
  if (phase === 'leaving') return 'idle'
  return phase
}
