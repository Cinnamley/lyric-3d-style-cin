import { defineConfig } from 'vite'
import { existsSync } from 'node:fs'
export default defineConfig({
  define:{'import.meta.env.HAS_SAMPLE':JSON.stringify(existsSync('public/sample.mp3'))},
  base:'./',
  build:{assetsInlineLimit:200000, modulePreload:false,
    rolldownOptions:{output:{codeSplitting:false}}}
})
