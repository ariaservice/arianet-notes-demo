/**
 * Light and dark: follows the system until the visitor picks one, then remembers the choice.
 * index.html applies the stored choice before the first paint, so the page never flashes.
 */
const KEY = 'arianet-baas-starter:theme'

type Theme = 'light' | 'dark'

function stored(): Theme | null {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

export function currentTheme(): Theme {
  return stored() ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
}

export function toggleTheme(): Theme {
  const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark'
  document.documentElement.dataset.theme = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // Storage refused: the choice lasts as long as the page.
  }
  return next
}
