/**
 * Where the app's project is. «Git و Deploy» sets both values in the build's environment; locally
 * they come from .env (copy .env.example). Both are public: the anon key ships inside the site,
 * and row level security decides what it can do.
 */
export const BAAS_URL: string = (import.meta.env.ARIANET_BAAS_URL ?? '').trim()
export const BAAS_ANON_KEY: string = (import.meta.env.ARIANET_BAAS_ANON_KEY ?? '').trim()

export const configured = (): boolean => /^https?:\/\//.test(BAAS_URL) && BAAS_ANON_KEY.length > 0

export const DOCS = {
  home: 'https://docs.ariaservice.net/baas/overview',
  quickstart: 'https://docs.ariaservice.net/baas/quickstart',
  git: 'https://docs.ariaservice.net/baas/git',
  auth: 'https://docs.ariaservice.net/baas/auth-api',
  rest: 'https://docs.ariaservice.net/baas/rest-api',
  security: 'https://docs.ariaservice.net/baas/security',
  storage: 'https://docs.ariaservice.net/baas/storage-api',
  realtime: 'https://docs.ariaservice.net/baas/realtime',
  functions: 'https://docs.ariaservice.net/baas/functions',
  sites: 'https://docs.ariaservice.net/baas/sites'
} as const

export const REPO_URL = 'https://github.com/ariaservice/arianet-baas-starter'

/** The bucket and the function this app uses (declared in arianet/config.toml). */
export const IMAGE_BUCKET = 'note-images'
export const STATS_FUNCTION = 'note-stats'
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
