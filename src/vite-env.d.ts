/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly ARIANET_BAAS_URL?: string
  readonly ARIANET_BAAS_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
