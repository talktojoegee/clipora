import { describe, expect, it } from 'vitest'
import { cleanMachineId, parseMacIdentity, parseWindowsGuid, readMachineIdentity } from './machine-identity'

describe('machine identity', () => {
  it('reads a Mac serial and hardware UUID from ioreg text', () => {
    const parsed = parseMacIdentity(`
      "IOPlatformSerialNumber" = "C02XL0GYJGH5"
      "IOPlatformUUID" = "A1B2C3D4-E5F6-7890-ABCD-EF1234567890"
    `)
    expect(parsed.serial).toBe('C02XL0GYJGH5')
    expect(parsed.hardwareId).toBe('A1B2C3D4-E5F6-7890-ABCD-EF1234567890')
  })

  it('drops placeholder serials', () => {
    expect(cleanMachineId('To be filled by O.E.M.')).toBeNull()
    expect(cleanMachineId('System Serial Number')).toBeNull()
    expect(parseMacIdentity('"IOPlatformSerialNumber" = "Default string"').serial).toBeNull()
  })

  it('reads a Windows machine guid', () => {
    expect(parseWindowsGuid('    MachineGuid    REG_SZ    1234abcd-12ab-12ab-12ab-1234567890ab')).toBe('1234abcd-12ab-12ab-12ab-1234567890ab')
  })

  it('asks the Mac for its real identity and keeps only usable values', async () => {
    const calls: string[] = []
    const identity = await readMachineIdentity('darwin', async (command) => {
      calls.push(command)
      if (command === 'ioreg') return '"IOPlatformSerialNumber" = "To be filled by O.E.M."\n"IOPlatformUUID" = "A1B2C3D4-E5F6-7890-ABCD-EF1234567890"'
      if (command === 'sysctl') return 'Mac14,6\n'
      return 'Studio Mac\n'
    })
    expect(calls).toEqual(['ioreg', 'sysctl', 'scutil'])
    expect(identity.platform).toBe('mac')
    expect(identity.serial).toBeNull()
    expect(identity.hardwareId).toBe('A1B2C3D4-E5F6-7890-ABCD-EF1234567890')
    expect(identity.model).toBe('Mac14,6')
    expect(identity.computerName).toBe('Studio Mac')
  })
})
