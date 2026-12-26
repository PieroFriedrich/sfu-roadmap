import { useState } from 'react'

// Also read by a small script in index.html and privacy.html, so the page never flashes.
const KEY = 'sfu-roadmap-theme'
const THEMES = ['device', 'light', 'dark'] as const
const LABELS = { device: '◐ Auto', light: '☀ Light', dark: '☾ Dark' }

/** Switches between the device's colours, light and dark. */
export function ThemeButton() {
  const [theme, setTheme] = useState(
    () => THEMES.find((t) => t === document.documentElement.dataset.theme) ?? 'device',
  )

  function change() {
    const next = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]
    setTheme(next)
    if (next === 'device') delete document.documentElement.dataset.theme
    else document.documentElement.dataset.theme = next
    try {
      if (next === 'device') localStorage.removeItem(KEY)
      else localStorage.setItem(KEY, next)
    } catch {
      // Storage is blocked: the choice lasts until reload.
    }
  }

  return (
    <button type="button" className="quiet" title="Change colours" onClick={change}>
      {LABELS[theme]}
    </button>
  )
}
