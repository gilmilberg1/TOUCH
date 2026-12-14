// Renders the classic deck's twelve court cards (src/ui/deck/{J,Q,K}*.svg) to PNG at 720 x 1046, for skin_faces.py.
// Run: node scripts/deck/render_courts.cjs <output folder>   (Playwright; TOUCH_CHROMIUM may name the Chromium binary)
const { chromium } = require('playwright')
const path = require('path')
const fs = require('fs')
;(async () => {
  const out = process.argv[2]
  const deck = path.join(__dirname, '..', '..', 'src', 'ui', 'deck')
  const browser = await chromium.launch(process.env.TOUCH_CHROMIUM ? { executablePath: process.env.TOUCH_CHROMIUM } : {})
  const page = await browser.newPage({ viewport: { width: 720, height: 1046 } })
  for (const r of 'JQK') for (const s of 'CDHS') {
    // The SVG is inlined: an <img> on a blank page may not load a local file.
    const svg = fs.readFileSync(path.join(deck, r + s + '.svg'), 'utf8')
    await page.setContent(`<body style="margin:0;background:transparent"><img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" style="width:720px;height:1046px;display:block"></body>`)
    await page.waitForFunction(() => document.images[0].complete && document.images[0].naturalWidth > 0)
    await page.screenshot({ path: path.join(out, r + s + '.png'), omitBackground: true })
  }
  await browser.close()
})()
