import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/TOUCH/' : '/',
  define: {
    // The game's version number (package.json), raised on every push and shown in About.
    __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version),
  },
}))
