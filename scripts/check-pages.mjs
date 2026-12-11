import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  const origin = `http://127.0.0.1:${server.httpServer.address().port}`
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  browser = await chromium.launch({ executablePath: process.env.TOUCH_CHROMIUM })
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('requestfailed', request => errors.push(request.url()))
  page.on('response', response => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`)
  })
  await page.goto(origin + '/TOUCH/')
  await page.getByRole('button', { name: 'Play now' }).waitFor()
  const workerReady = page.waitForEvent('worker')
  await page.getByRole('button', { name: 'Play now' }).click()
  // Play now opens the computer setup; its Start game button deals.
  await page.getByRole('button', { name: 'Start game' }).click()
  await page.getByRole('button', { name: 'Call TOUCH' }).waitFor()
  assert.equal(await page.getByLabel('Version ' + version).innerText(), version)
  assert.ok((await workerReady).url().startsWith(origin + '/TOUCH/assets/'))
  const assets = await page.locator('script[src], link[rel="stylesheet"]').evaluateAll(elements =>
    elements.map(element => element.src || element.href))
  assert.ok(assets.length >= 2 && assets.every(url => url.startsWith(origin + '/TOUCH/assets/')))
  assert.deepEqual(errors, [])
  console.log(`Verified /TOUCH/ version ${version}, board, styles and worker.`)
} finally {
  await browser?.close()
  await server.close()
}
