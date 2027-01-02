import { test, expect } from '@playwright/test'
import { named } from './names'
// The owner key of the server on port 4186 is set in playwright.rooms.config.ts.
const site = 'http://127.0.0.1:4186/TOUCH/'
const KEY = 'e2e-owner-key'
const api = (path: string) => new URL(path, site).href
const token = (n: number) => n.toString(16).padStart(64, 'a')

test('the owner opens a test cup; a player joins, gets a match against a bot, marks hours and confirms the time', async ({ browser }) => {
  test.setTimeout(90000)
  const contexts = await Promise.all([0, 1].map(() => browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })))
  for (const context of contexts) await context.addInitScript(() => localStorage.setItem('touch-tutorial-complete', '1'))
  const [owner, gil] = await Promise.all(contexts.map(c => c.newPage()))
  try {
    // The owner opens registration from the admin's monthly cup card.
    await owner.goto(site + '#admin')
    await owner.getByLabel('Admin key').fill(KEY)
    await owner.getByRole('button', { name: 'Enter' }).click()
    await owner.locator('.ob-nav').getByRole('button', { name: 'Events', exact: true }).click()
    const card = owner.locator('.adm-card', { hasText: 'Monthly cup' })
    await card.getByRole('button', { name: 'Open test cup now' }).click()
    await owner.getByRole('dialog').getByRole('button', { name: 'Open', exact: true }).click()
    await expect(card).toContainText('registration')

    // Someone registers first, so Gil sits at the second pair and meets the one bot.
    const join = (n: number, name: string) => owner.request.post(api('/api/monthly/join'), { headers: { Authorization: 'Bearer ' + token(n) }, data: { profile: { name, tag: '1234' } } })
    expect((await join(1, 'Dana')).ok()).toBe(true)

    await named(gil, 'Gil')
    await gil.goto(site)
    // The lobby coin opens the cup (unless another test's scheduled event holds that place).
    await gil.waitForTimeout(2500)
    if (await gil.locator('.monthly-medal').count()) await gil.locator('.monthly-medal').click()
    else { await gil.goto(site + '#monthly'); await gil.reload() }
    await expect(gil.getByRole('heading', { name: 'Registration is open' })).toBeVisible()
    await gil.getByRole('button', { name: 'Join the cup' }).click()
    await expect(gil.getByRole('heading', { name: 'You are in' })).toBeVisible()
    await gil.screenshot({ path: 'test-results/monthly-registration.png' })
    expect((await join(2, 'Noam')).ok()).toBe(true)

    // The owner closes registration: three people, four seats, two rounds.
    expect((await owner.request.post(api('/api/admin/monthly'), { headers: { Authorization: 'Bearer ' + KEY }, data: { op: 'step' } })).ok()).toBe(true)
    await gil.reload()
    await expect(gil.locator('.monthly-round')).toHaveText('ROUND 1 OF 2')
    const hours = gil.locator('.monthly-day button')
    expect(await hours.count()).toBeGreaterThan(3)
    await hours.nth(1).click()
    await hours.nth(2).click()
    await gil.getByRole('button', { name: 'Save my hours (2)' }).click()
    // The bot is free at every hour: Gil's first hour is proposed, and one tap sets it.
    await expect(gil.locator('.monthly-proposal')).toContainText('First shared hour')
    await gil.locator('.monthly-proposal').getByRole('button', { name: 'Confirm' }).click()
    await expect(gil.locator('.monthly-match')).toContainText('Your match is set for')
    await expect(gil.locator('.monthly-pair')).toHaveCount(3)
    await expect(gil.locator('.monthly-pair .you')).toHaveText('Gil')
    await gil.screenshot({ path: 'test-results/monthly-match.png', fullPage: true })
  } finally {
    await owner.request.post(api('/api/admin/monthly'), { headers: { Authorization: 'Bearer ' + KEY }, data: { op: 'cancel' } })
    await Promise.all(contexts.map(c => c.close()))
  }
})
