export function RangeControl({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
}: {
  id: string
  label: string
  value: number
  min: number
  max: number
  step?: number
  suffix?: string
  onChange: (value: number) => void
}) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-4">
        <label htmlFor={id} className="text-xs font-medium text-zinc-300">{label}</label>
        <output htmlFor={id} aria-live="off" className="font-mono text-[11px] tabular-nums text-zinc-400">
          {value}{suffix}
        </output>
      </div>
      <input
        id={id}
        className="range block w-full"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  )
}
