// Lays the production build out for Cloudflare Pages under the same /TOUCH/ path as GitHub Pages,
// so the game, the APK and shared links keep their addresses. The page itself is never cached
// (each opening asks for the latest version); the hashed assets it points to are cached for good.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'

const out = new URL('../cloudflare/', import.meta.url)
rmSync(out, { recursive: true, force: true })
mkdirSync(new URL('TOUCH/', out), { recursive: true })
cpSync(new URL('../dist/', import.meta.url), new URL('TOUCH/', out), { recursive: true })
writeFileSync(new URL('_redirects', out), '/ /TOUCH/ 302\n')
writeFileSync(new URL('_headers', out), [
  '/TOUCH/', '  Cache-Control: no-cache',
  '/TOUCH/*.html', '  Cache-Control: no-cache',
  '/TOUCH/assets/*', '  Cache-Control: public, max-age=31536000, immutable',
  '',
].join('\n'))
console.log('Cloudflare Pages output ready in cloudflare/ (serves /TOUCH/).')
