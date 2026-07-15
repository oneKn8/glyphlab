import { describe, expect, it } from 'vitest'
import { columnsForMessageTarget, toMessageSafeText } from './message-safe'

describe('toMessageSafeText', () => {
  it('replaces layout spaces with visible-width Braille blanks', () => {
    expect(toMessageSafeText('  +  \n + ', 'ascii')).toBe('⠀⠀+\n⠀+')
  })

  it('uses emoji placeholders for emoji mosaics', () => {
    expect(toMessageSafeText(' 🟥', 'emoji')).toBe('▫️🟥')
  })

  it('has deterministic non-DOM fallback widths', () => {
    expect(columnsForMessageTarget('ascii', 'iphone-standard')).toBe(18)
    expect(columnsForMessageTarget('emoji', 'off')).toBeNull()
  })
})
