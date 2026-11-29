import { defineConfig } from 'vite'

// The Git deploy builds the site with ARIANET_BAAS_URL and ARIANET_BAAS_ANON_KEY in the environment.
// envPrefix exposes exactly those (and VITE_*) to the browser code as import.meta.env.*. Both values
// are public by design: the anon key only does what your row level security policies allow.
export default defineConfig({
  envPrefix: ['VITE_', 'ARIANET_BAAS_URL', 'ARIANET_BAAS_ANON_KEY'],
  build: {
    outDir: 'dist',
    target: 'es2022',
    sourcemap: false
  }
})
