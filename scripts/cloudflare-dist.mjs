// Lays the production build out for Cloudflare Pages under the same /TOUCH/ path as GitHub Pages,
// so the game, the APK and shared links keep their addresses. The page itself is never cached
// (each opening asks for the latest version); the hashed assets it points to are cached for good.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'

/**
 * The newest Android APK from the repository's releases, served at /TOUCH/downloads/TOUCH.apk.
 * A private repository needs GITHUB_TOKEN (a read-only token set as a Cloudflare build variable).
 * Without it the build still succeeds; only the download is missing.
 */
async function latestApk() {
  const token = process.env.GITHUB_TOKEN
  if (!token) {
    // A public repository serves the newest APK at a fixed address, with no API rate limit.
    const file = await fetch('https://github.com/gilmilberg1/TOUCH/releases/latest/download/TOUCH.apk')
    if (!file.ok) throw new Error('download ' + file.status)
    return Buffer.from(await file.arrayBuffer())
  }
  const headers = { 'User-Agent': 'touch-build', Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token }
  const release = await fetch('https://api.github.com/repos/gilmilberg1/TOUCH/releases/latest', { headers })
  if (!release.ok) throw new Error('release lookup ' + release.status)
  const asset = (await release.json()).assets.find(a => a.name === 'TOUCH.apk')
  if (!asset) throw new Error('no TOUCH.apk in the latest release')
  const file = await fetch(asset.url, { headers: { ...headers, Accept: 'application/octet-stream' } })
  if (!file.ok) throw new Error('download ' + file.status)
  return Buffer.from(await file.arrayBuffer())
}

const out = new URL('../cloudflare/', import.meta.url)
rmSync(out, { recursive: true, force: true })
mkdirSync(new URL('TOUCH/', out), { recursive: true })
cpSync(new URL('../dist/', import.meta.url), new URL('TOUCH/', out), { recursive: true })
writeFileSync(new URL('_redirects', out), '/ /TOUCH/ 302\n')
try {
  mkdirSync(new URL('TOUCH/downloads/', out), { recursive: true })
  writeFileSync(new URL('TOUCH/downloads/TOUCH.apk', out), await latestApk())
  console.log('Added the latest Android APK.')
} catch (error) {
  console.warn('The Android APK was not added:', error.message)
}
writeFileSync(new URL('_headers', out), [
  '/TOUCH/', '  Cache-Control: no-cache',
  '/TOUCH/*.html', '  Cache-Control: no-cache',
  '/TOUCH/assets/*', '  Cache-Control: public, max-age=31536000, immutable',
  '/TOUCH/downloads/*', '  Cache-Control: no-cache', '  Content-Type: application/vnd.android.package-archive',
  '',
].join('\n'))
console.log('Cloudflare Pages output ready in cloudflare/ (serves /TOUCH/).')
