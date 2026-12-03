import type { MachineIdentity } from '@shared/types/desktop'

export interface AccountMachine {
  platform: 'mac' | 'windows'
  serial?: string
  hardwareId?: string
  model?: string
  computerName?: string
}

export async function thisMachine(): Promise<AccountMachine | null> {
  const desktop = window.clipora
  if (!desktop?.app.machine) return null
  try {
    const result = await desktop.app.machine()
    if (!result.ok) return null
    return accountMachine(result.data)
  } catch {
    return null
  }
}

export function accountMachine(identity: MachineIdentity): AccountMachine | null {
  if (identity.platform !== 'mac' && identity.platform !== 'windows') return null
  return {
    platform: identity.platform,
    ...(identity.serial ? { serial: identity.serial } : {}),
    ...(identity.hardwareId ? { hardwareId: identity.hardwareId } : {}),
    ...(identity.model ? { model: identity.model } : {}),
    ...(identity.computerName ? { computerName: identity.computerName } : {}),
  }
}
