import { useState } from 'react'
import { Bookmark, Save, Trash2 } from 'lucide-react'
import { listPresets } from '../lib/presets'
import { useStore } from '../state/store'
import { SectionTitle } from './SectionTitle'

export function PresetsPanel() {
  const { savePresetAs, applyPreset, removePreset } = useStore()
  const [name, setName] = useState('')
  // presetsVersion in the store value changes on every save/delete, so this
  // component re-renders and re-reads the list without an explicit dependency.
  const presets = listPresets()

  const save = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    if (savePresetAs(trimmed)) setName('')
  }

  return (
    <div className="mt-8 border-t border-zinc-800 pt-6">
      <SectionTitle icon={Bookmark}>Presets</SectionTitle>
      <div className="mt-3 flex gap-2">
        <label htmlFor="preset-name" className="sr-only">Preset name</label>
        <input
          id="preset-name"
          className="min-w-0 flex-1 border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 outline-none focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400/30"
          placeholder="Name this look"
          value={name}
          maxLength={60}
          spellCheck="false"
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); save() } }}
        />
        <button
          type="button"
          className="flex items-center gap-1.5 border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-100 hover:border-zinc-500 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
          disabled={!name.trim()}
          onClick={save}
        >
          <Save aria-hidden="true" className="size-3.5" /> Save
        </button>
      </div>

      {presets.length === 0 ? (
        <p className="mt-3 text-[11px] text-zinc-600">No saved presets yet. Settings also autosave and restore on reload.</p>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {presets.map((preset) => (
            <li key={preset.name} className="flex items-center gap-2 border border-zinc-800 bg-zinc-900/40 px-2 py-1.5">
              <button
                type="button"
                className="min-w-0 flex-1 truncate text-left text-xs font-medium text-zinc-200 hover:text-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                onClick={() => applyPreset(preset.name)}
              >
                {preset.name}
              </button>
              <button
                type="button"
                className="flex shrink-0 items-center gap-1 border border-zinc-800 px-1.5 py-1 text-[10px] text-zinc-500 hover:border-red-500/60 hover:text-red-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                onClick={() => removePreset(preset.name)}
                aria-label={`Delete preset ${preset.name}`}
              >
                <Trash2 aria-hidden="true" className="size-3" /> Delete
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
