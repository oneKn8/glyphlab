import { ChevronDown } from 'lucide-react'
import { type ReactNode } from 'react'

// Shared labeled <select> with the studio's square, appearance-none styling and
// a chevron affordance. Keeps every treatment/export dropdown consistent and
// keyboard-reachable with a real <label> association.
export function SelectField({
  id,
  label,
  value,
  onChange,
  disabled = false,
  children,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <label htmlFor={id} className="block text-xs font-medium text-zinc-300">
      {label}
      <span className="relative mt-2 block">
        <select
          id={id}
          className="w-full appearance-none border border-zinc-700 bg-zinc-900 px-3 py-2 pr-8 text-xs text-zinc-100 outline-none focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400/30 disabled:cursor-not-allowed disabled:opacity-40"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {children}
        </select>
        <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-2.5 top-2.5 size-3.5 text-zinc-500" />
      </span>
    </label>
  )
}
