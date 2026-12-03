import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Strikethrough, Underline } from 'lucide-react'
import type { ReactElement } from 'react'
import { matchesPreset, selectedWash, styleToCss, typefaces, type TypePreset, type TypeStyle } from '@renderer/data/type-style'
import { SelectMenu } from '@renderer/components/SelectMenu'
import { SleekSlider } from '@renderer/components/editor/SleekSlider'
import { cn } from '@renderer/lib/utils'

export function TypeFormat({
  style,
  presets,
  onChange,
  onPreset,
}: {
  style: TypeStyle
  presets: TypePreset[]
  onChange: (patch: Partial<TypeStyle>) => void
  onPreset: (preset: TypePreset) => void
}): ReactElement {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {presets.map((preset) => (
          <button
            key={preset.id}
            type="button"
            aria-pressed={matchesPreset(style, preset.style)}
            className={cn(
              'rounded-2xl border px-2 py-3 text-center transition duration-200 ease-out',
              matchesPreset(style, preset.style) ? selectedWash : 'border-white/8 bg-white/[0.03] hover:border-white/16 hover:bg-white/[0.06]',
            )}
            onClick={() => onPreset(preset)}
          >
            <span className="inline-block max-w-full truncate px-2 py-0.5" style={styleToCss({ ...preset.style, fontSize: Math.min(preset.style.fontSize, 15) })}>
              {preset.sample}
            </span>
            <span className="mt-1 block text-[11px] text-[#9a9aac]">{preset.name}</span>
          </button>
        ))}
      </div>

      <label className="block text-[11px] tracking-wide text-[#9a9aac] uppercase">
        Font
        <SelectMenu
          label="Font"
          className="mt-1.5 h-10 w-full px-3 text-sm text-[#f5f5fa] normal-case"
          value={typefaces.find((face) => face.family === style.fontFamily)?.family ?? typefaces[0].family}
          options={typefaces.map((face) => ({ value: face.family, label: face.label }))}
          onChange={(fontFamily) => onChange({ fontFamily })}
        />
      </label>

      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <label className="text-[11px] tracking-wide text-[#9a9aac] uppercase">
          Size
          <input
            className="mt-1.5 h-10 w-full px-3 text-sm text-[#f5f5fa]"
            inputMode="numeric"
            value={String(style.fontSize)}
            onChange={(event) => {
              const size = Number(event.target.value)
              if (Number.isInteger(size) && size >= 8 && size <= 96) onChange({ fontSize: size })
            }}
          />
        </label>
        <div className="flex h-10 items-center gap-0.5 rounded-2xl border border-white/8 bg-white/[0.03] p-1">
          <Toggle pressed={style.bold} label="Bold" onClick={() => onChange({ bold: !style.bold })}>
            <Bold className="size-3.5" />
          </Toggle>
          <Toggle pressed={style.italic} label="Italic" onClick={() => onChange({ italic: !style.italic })}>
            <Italic className="size-3.5" />
          </Toggle>
          <Toggle pressed={style.underline} label="Underline" onClick={() => onChange({ underline: !style.underline })}>
            <Underline className="size-3.5" />
          </Toggle>
          <Toggle pressed={style.strike} label="Strikethrough" onClick={() => onChange({ strike: !style.strike })}>
            <Strikethrough className="size-3.5" />
          </Toggle>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex h-10 items-center gap-0.5 rounded-2xl border border-white/8 bg-white/[0.03] p-1">
          <Toggle pressed={style.align === 'left'} label="Align left" onClick={() => onChange({ align: 'left' })}>
            <AlignLeft className="size-3.5" />
          </Toggle>
          <Toggle pressed={style.align === 'center'} label="Align center" onClick={() => onChange({ align: 'center' })}>
            <AlignCenter className="size-3.5" />
          </Toggle>
          <Toggle pressed={style.align === 'right'} label="Align right" onClick={() => onChange({ align: 'right' })}>
            <AlignRight className="size-3.5" />
          </Toggle>
        </div>
        <button
          type="button"
          aria-pressed={style.uppercase}
          className={cn(
            'h-10 rounded-2xl border px-3 text-xs tracking-wide transition duration-200',
            style.uppercase ? selectedWash : 'border-white/8 bg-white/[0.03] text-[#c8c8d4] hover:bg-white/[0.06]',
          )}
          onClick={() => onChange({ uppercase: !style.uppercase })}
        >
          Caps
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <ColorField label="Text" value={toHex(style.color)} onChange={(color) => onChange({ color })} />
        <ColorField label="Fill" value={toHex(style.background)} onChange={(background) => onChange({ background, fillOpacity: style.fillOpacity === 0 ? 100 : style.fillOpacity })} />
      </div>
      <SleekSlider label="Fill opacity" min={0} max={100} step={1} value={style.fillOpacity} onChange={(fillOpacity) => onChange({ fillOpacity })} />
      <div className="grid grid-cols-2 gap-2">
        <ColorField label="Border" value={toHex(style.borderColor)} onChange={(borderColor) => onChange({ borderColor, borderWidth: style.borderWidth === 0 ? 1.5 : style.borderWidth })} />
      </div>
      <SleekSlider label="Border width" min={0} max={8} step={0.5} value={style.borderWidth} onChange={(borderWidth) => onChange({ borderWidth })} />
      <SleekSlider label="Border opacity" min={0} max={100} step={1} value={style.borderOpacity} onChange={(borderOpacity) => onChange({ borderOpacity })} />
      <button type="button" className="text-xs text-[#b7b7c6] underline-offset-2 hover:text-white hover:underline" onClick={() => onChange({ fillOpacity: 0, borderWidth: 0 })}>
        Clear fill
      </button>
      <SleekSlider label="Letter spacing" min={-1} max={8} step={0.2} value={style.letterSpacing} onChange={(letterSpacing) => onChange({ letterSpacing })} />
    </div>
  )
}

function Toggle({
  pressed,
  label,
  onClick,
  children,
}: {
  pressed: boolean
  label: string
  onClick: () => void
  children: ReactElement
}): ReactElement {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cn(
        'grid size-8 place-items-center rounded-xl transition duration-200 ease-out',
        pressed ? 'bg-primary text-white' : 'text-[#d0d0dc] hover:bg-white/8',
      )}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }): ReactElement {
  return (
    <label className="text-[11px] tracking-wide text-[#9a9aac] uppercase">
      {label}
      <input type="color" aria-label={label} className="mt-1.5 h-10 w-full cursor-pointer p-1" value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}

function toHex(color: string): string {
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#ffffff'
}
