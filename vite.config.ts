import { execFileSync } from 'node:child_process'
import { defineConfig } from 'vite'

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/TOUCH/' : '/',
  define: {
    __BUILD_SHA__: JSON.stringify(execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8' }).trim()),
  },
}))
