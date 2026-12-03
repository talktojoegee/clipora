import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const runCommand = promisify(execFile)

export interface MachineIdentity {
  platform: 'mac' | 'windows' | 'other'
  serial: string | null
  hardwareId: string | null
  model: string | null
  computerName: string | null
}

export type CommandRunner = (command: string, args: string[]) => Promise<string>

const placeholderIds = new Set([
  'to be filled by o.e.m.',
  'to be filled by oem',
  'default string',
  'system serial number',
  'system product name',
  'none',
  'not specified',
  'not available',
  'chassis serial number',
  '0',
  '00000000',
  '00000000-0000-0000-0000-000000000000',
  'ffffffff-ffff-ffff-ffff-ffffffffffff',
])

export function cleanMachineId(value: string): string | null {
  const serial = value.trim()
  if (placeholderIds.has(serial.toLowerCase())) return null
  if (!/^[A-Za-z0-9-]{4,64}$/.test(serial)) return null
  return serial
}

export function cleanMachineLabel(value: string): string | null {
  const label = value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 80)
  if (!label || placeholderIds.has(label.toLowerCase())) return null
  return label
}

export function parseMacIdentity(ioreg: string): { serial: string | null; hardwareId: string | null } {
  const serial = ioreg.match(/"IOPlatformSerialNumber"\s*=\s*"([^"]*)"/)?.[1] ?? ''
  const hardwareId = ioreg.match(/"IOPlatformUUID"\s*=\s*"([^"]*)"/)?.[1] ?? ''
  return { serial: cleanMachineId(serial), hardwareId: cleanMachineId(hardwareId) }
}

export function parseWindowsGuid(regQuery: string): string | null {
  const match = regQuery.match(/MachineGuid\s+REG_SZ\s+(\S+)/i)
  return cleanMachineId(match?.[1] ?? regQuery)
}

function namedPlatform(platform: NodeJS.Platform): MachineIdentity['platform'] {
  if (platform === 'darwin') return 'mac'
  if (platform === 'win32') return 'windows'
  return 'other'
}

async function text(run: CommandRunner, command: string, args: string[]): Promise<string> {
  try {
    return await run(command, args)
  } catch {
    return ''
  }
}

export async function readMachineIdentity(platform: NodeJS.Platform, run: CommandRunner = defaultRunner): Promise<MachineIdentity> {
  const named = namedPlatform(platform)
  if (named === 'mac') {
    const [ioreg, model, computerName] = await Promise.all([
      text(run, 'ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice']),
      text(run, 'sysctl', ['-n', 'hw.model']),
      text(run, 'scutil', ['--get', 'ComputerName']),
    ])
    const ids = parseMacIdentity(ioreg)
    return { platform: 'mac', ...ids, model: cleanMachineLabel(model), computerName: cleanMachineLabel(computerName) }
  }
  if (named === 'windows') {
    const [serial, guid, model, computerName] = await Promise.all([
      text(run, 'powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '(Get-CimInstance -ClassName Win32_BIOS).SerialNumber']),
      text(run, 'reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid']),
      text(run, 'powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '(Get-CimInstance -ClassName Win32_ComputerSystem).Model']),
      text(run, 'powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '$env:COMPUTERNAME']),
    ])
    return {
      platform: 'windows',
      serial: cleanMachineId(serial),
      hardwareId: parseWindowsGuid(guid),
      model: cleanMachineLabel(model),
      computerName: cleanMachineLabel(computerName),
    }
  }
  return { platform: 'other', serial: null, hardwareId: null, model: null, computerName: null }
}

async function defaultRunner(command: string, args: string[]): Promise<string> {
  const result = await runCommand(command, args, { timeout: 4000, windowsHide: true, encoding: 'utf8' })
  return typeof result.stdout === 'string' ? result.stdout : ''
}
