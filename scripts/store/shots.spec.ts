import { test, type Browser, type Page } from '@playwright/test'

const site = 'http://127.0.0.1:4196/TOUCH/'
const out = new URL('../../docs/store/', import.meta.url).pathname
const KEY = 'store-shots-key'
// 360×640 CSS pixels at 3× = 1080×1920, the store's phone size.
async function phone(browser: Browser, language: 'en' | 'he', table: string, name: string) {
  const context = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, locale: language === 'he' ? 'he-IL' : 'en-US' })
  const page = await context.newPage()
  await page.addInitScript(([language, table, name]) => {
    if (sessionStorage.getItem('seeded')) return
    localStorage.setItem('touch-preferences-v1', JSON.stringify({ language, difficulty: 'hard', speed: 500, orientation: 'auto', tableColor: table, sound: false }))
    localStorage.setItem('touch-tutorial-complete', '1')
    localStorage.setItem('touch-intro-seen', '1')
    localStorage.setItem('touch-profile', JSON.stringify({ name, tag: '2048' }))
    sessionStorage.setItem('seeded', '1')
  }, [language, table, name] as const)
  return { context, page }
}
const shot = (page: Page, file: string) => page.screenshot({ path: out + file, type: 'jpeg', quality: 88 })
const settle = (page: Page, ms = 1800) => page.waitForTimeout(ms)

for (const language of ['en', 'he'] as const) {
  const he = language === 'he'
  const name = he ? 'נועה' : 'Noa'
  test(`store screenshots (${language})`, async ({ browser }) => {
    // 1. The lobby on the Mahogany room, with the daily deal and the rewards.
    {
      const { context, page } = await phone(browser, language, 'photo', name)
      await page.goto(site)
      await page.locator('.lobby-nav [data-tab="rewards"]').waitFor()
      await settle(page, 2500)
      await shot(page, `screenshot-${language}-1-lobby.jpg`)
      // 5. Today's rewards.
      await page.locator('.lobby-nav [data-tab="rewards"]').click()
      await page.locator('.rewards-page .today-calendar').waitFor()
      await settle(page, 900)
      await shot(page, `screenshot-${language}-5-rewards.jpg`)
      await context.close()
    }
    // 2–3. A game against the computer in two 3D rooms.
    for (const [file, table] of [['2-game', 'photo'], ['3-room', 'vacation']] as const) {
      const { context, page } = await phone(browser, language, table, name)
      await page.goto(site)
      await page.locator('.entry-computer').click()
      await page.locator('.computer-setup .settings-done').click()
      await page.locator('button.touch').waitFor()
      await settle(page, 3500)
      await shot(page, `screenshot-${language}-${file}.jpg`)
      await context.close()
    }
    // 6. Skins: tables, card backs and TOUCH buttons, bought with coins earned in play.
    {
      const { context, page } = await phone(browser, language, 'photo', name)
      await page.goto(site)
      await page.locator('.lobby-nav [data-tab="skins"]').click()
      await settle(page, 1500)
      await shot(page, `screenshot-${language}-6-skins.jpg`)
      await context.close()
    }
  })
}

// Last, so the events they start do not show in the other screenshots.
for (const language of ['en', 'he'] as const) {
  const he = language === 'he'
  const name = he ? 'נועה' : 'Noa'
  test(`store event screenshot (${language})`, async ({ browser }) => {
    // 4. A scheduled event: groups drawn, bots fill the seats.
    {
      const { context, page } = await phone(browser, language, 'photo', name)
      const scheduled = await page.request.post(new URL('/api/admin/events', site).href,
        { headers: { Authorization: 'Bearer ' + KEY }, data: { theme: he ? 'midnight' : 'sapphire', size: 8, starts: Date.now() + 9_000 } })
      const { id } = await scheduled.json() as { id: string }
      await page.goto(site + '#event=' + id)
      await page.locator('.event-cta').click()
      await page.locator('.event-group tbody tr').first().waitFor()
      await page.locator('.event-live h2').waitFor({ timeout: 30_000 })
      await page.locator('.event-groups').waitFor()
      await page.waitForFunction(() => document.querySelectorAll('.event-group tbody small').length > 0, undefined, { timeout: 30_000 })
      await page.evaluate(() => document.querySelector('.event-tables')?.scrollIntoView({ block: 'start' }))
      await settle(page, 1200)
      await shot(page, `screenshot-${language}-4-event.jpg`)
      await context.close()
    }
  })
}
