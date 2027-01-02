import { test, expect, type Browser } from '@playwright/test'
import { named } from './names'
// A server of its own (playwright.rooms.config.ts): what these tests switch applies to every player on it.
const site = 'http://127.0.0.1:4187/TOUCH/'
const KEY = 'e2e-admin-key'
test.describe.configure({ mode: 'serial' })

async function pages(browser: Browser) {
  const contexts = await Promise.all([0, 1].map(() => browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })))
  for (const context of contexts) await context.addInitScript(() => { localStorage.setItem('touch-tutorial-complete', '1'); localStorage.setItem('touch-intro-seen', '1') })
  const [owner, player] = await Promise.all(contexts.map(c => c.newPage()))
  await owner.goto(site + '#admin')
  await owner.getByLabel('Admin key').fill(KEY)
  await owner.getByRole('button', { name: 'Enter' }).click()
  await expect(owner.getByRole('heading', { name: 'Board', exact: true })).toBeVisible()
  return { owner, player, close: () => Promise.all(contexts.map(c => c.close())) }
}

test('the lobby announcement, maintenance and a feature switch reach the players', async ({ browser }) => {
  const { owner, player, close } = await pages(browser)
  try {
    // Five pages in the bottom bar; the lobby is one of them.
    await owner.locator('.ob-nav').getByRole('button', { name: 'Lobby', exact: true }).click()
    await owner.getByLabel('Hebrew', { exact: true }).fill('גביע הערב ב־21:00')
    await owner.getByLabel('English', { exact: true }).fill('Cup tonight at 21:00')
    await owner.getByRole('radio', { name: 'Event' }).click()
    await expect(owner.locator('.adm-banner-preview .lobby-banner.event')).toContainText('Cup tonight at 21:00')
    await owner.getByRole('button', { name: 'Publish' }).click()
    await expect(owner.locator('.adm-toast').last()).toContainText('Announcement published')

    await player.goto(site)
    const banner = player.locator('.entry-actions .lobby-banner')
    await expect(banner).toHaveText(/Cup tonight at 21:00/)
    await banner.getByRole('button', { name: 'Dismiss' }).click()
    await expect(banner).toHaveCount(0)

    // Maintenance: online play closes in the lobby and on the server; the computer stays open.
    // A slider that must reach the end, then one confirmation.
    await owner.getByLabel('Slide to start maintenance').press('End')
    await owner.getByRole('dialog').getByRole('button', { name: 'Start maintenance' }).click()
    await expect(owner.locator('.adm-toast').last()).toContainText('Maintenance on')
    await player.reload()
    await expect(player.locator('.lobby-banner.important')).toContainText('under short maintenance')
    await expect(player.getByRole('button', { name: 'Find a player' })).toHaveCount(0)
    await expect(player.getByRole('button', { name: 'Play with a friend' })).toHaveCount(0)
    await expect(player.getByRole('button', { name: 'Play now' })).toBeVisible()
    const refused = await player.request.post(new URL('/api/rooms/' + 'a'.repeat(32) + '/create', site).href, { data: {} })
    expect(refused.status()).toBe(503)
    await owner.getByRole('button', { name: 'End maintenance' }).click()
    await expect(owner.locator('.adm-toast').last()).toContainText('Maintenance ended')

    // A switch: spectating off hides the club's live games; undo brings them back.
    await owner.locator('.adm-toggle', { hasText: 'Spectating' }).click()
    await expect(owner.locator('.adm-toast').last()).toContainText('Spectating is off')
    await player.reload()
    await expect(player.getByRole('button', { name: 'Find a player' })).toBeVisible()
    await player.locator('.lobby-nav [data-tab="club"]').click()
    await expect(player.locator('.club-live')).toHaveCount(0)
    await owner.locator('.adm-toast').last().getByRole('button', { name: 'Undo' }).click()
    await expect(owner.locator('.adm-toggle', { hasText: 'Spectating' }).locator('input')).toBeChecked()
    await player.reload()
    await player.locator('.lobby-nav [data-tab="club"]').click()
    await expect(player.locator('.club-live')).toBeVisible()
  } finally { await close() }
})

test('unmarked bots look like players; the owner hands a seat to a bot from the live screen', async ({ browser }) => {
  test.setTimeout(60000)
  const { owner, player, close } = await pages(browser)
  try {
    const scheduled = await owner.request.post(new URL('/api/admin/events', site).href, {
      headers: { Authorization: 'Bearer ' + KEY }, data: { theme: 'sapphire', size: 8, starts: Date.now() + 9_000, botLabel: false } })
    expect(scheduled.ok()).toBe(true)
    await named(player, 'Noa')
    await player.goto(site)
    await player.getByRole('button', { name: /^Event · Sapphire Cup/ }).click()
    await player.getByRole('button', { name: 'Reserve my seat' }).click()
    await expect(player.getByRole('heading', { name: 'Your match is ready' })).toBeVisible({ timeout: 25000 })
    await expect(player.locator('.event-group tbody tr')).toHaveCount(8)
    await expect(player.locator('.event-group', { hasText: 'BOT' })).toHaveCount(0)

    // The owner always sees who is a bot, and can put one in a player's seat.
    // Live tables are on the Events page now.
    await owner.locator('.ob-nav').getByRole('button', { name: 'Events', exact: true }).click()
    const card = owner.locator('.adm-live')
    await expect(card).toContainText('1 players · 7 bots')
    await card.getByText('Players', { exact: true }).click()
    await card.getByRole('button', { name: 'Bot takes over' }).click()
    await owner.getByRole('dialog').getByRole('button', { name: 'Replace' }).click()
    await expect(owner.locator('.adm-toast').last()).toContainText('A bot took the seat')
    await expect(card).toContainText('0 players · 8 bots')
  } finally { await close() }
})

test('the owner finds a player by name and blocks rated play; the server refuses their search', async ({ browser }) => {
  const { owner, player, close } = await pages(browser)
  try {
    // A search teaches the server this device's name.
    await named(player, 'Rami')
    await player.goto(site)
    await player.getByRole('button', { name: 'Find a player' }).click()
    await expect(player.getByRole('heading', { name: 'Finding a player' })).toBeVisible()
    await player.getByRole('button', { name: 'Cancel search' }).click()

    await owner.locator('.ob-nav').getByRole('button', { name: 'Players', exact: true }).click()
    await owner.getByLabel('Search players').fill('rami')
    await owner.locator('.adm-people li', { hasText: 'Rami' }).first().click()
    const sheet = owner.getByRole('dialog')
    await sheet.getByRole('button', { name: /Block…/ }).click()
    await sheet.getByLabel('Reason (only you see it)').fill('e2e')
    await sheet.getByRole('button', { name: 'Block', exact: true }).click()
    await expect(owner.locator('.adm-toast').last()).toContainText('Player blocked')
    await expect(sheet).toContainText('Blocked from rated')

    // The name is remembered, so the search starts at once.
    await player.goto(site)
    await player.getByRole('button', { name: 'Find a player' }).click()
    await expect(player.getByRole('heading', { name: 'Rated play is closed for you' })).toBeVisible()

    // Unblocking opens the search again.
    await sheet.getByRole('button', { name: 'Unblock' }).click()
    await expect(owner.locator('.adm-toast').last()).toContainText('Unblocked')
    await player.getByRole('button', { name: 'Back to home' }).click()
    await player.getByRole('button', { name: 'Find a player' }).click()
    await expect(player.getByRole('heading', { name: 'Finding a player' })).toBeVisible()
  } finally { await close() }
})

test('the board says what waits for the owner and its button opens the fix; the bar glides between five pages', async ({ browser }) => {
  const { owner, close } = await pages(browser)
  try {
    const off = await owner.request.post(new URL('/api/admin/settings', site).href, { headers: { Authorization: 'Bearer ' + KEY }, data: { features: { daily: false } } })
    expect(off.ok()).toBe(true)
    await owner.reload()
    await expect(owner.locator('.ob-title').first()).toHaveText('One thing waits for you')
    const need = owner.locator('.ob-need', { hasText: 'Daily challenge is off' })
    await need.getByRole('button', { name: 'Open' }).click()
    await expect(owner.getByRole('heading', { name: 'Lobby', exact: true })).toBeVisible()
    await expect(owner.locator('.ob-nav button.on')).toHaveText('Lobby')
    await expect(owner).toHaveURL(/#admin\/lobby$/)
    // Each page of the bar opens in place; the old addresses still land on the page that holds them.
    for (const name of ['Events', 'Players', 'Data', 'Board']) {
      await owner.locator('.ob-nav').getByRole('button', { name, exact: true }).click()
      await expect(owner.getByRole('heading', { name, exact: true })).toBeVisible()
    }
    // A hash change alone does not reload the page.
    await owner.goto(site + '#admin/live')
    await owner.reload()
    await expect(owner.getByRole('heading', { name: 'Events', exact: true })).toBeVisible()
    await owner.request.post(new URL('/api/admin/settings', site).href, { headers: { Authorization: 'Bearer ' + KEY }, data: { features: { daily: true } } })
    await owner.goto(site + '#admin')
    await owner.reload()
    await expect(owner.locator('.ob-title').first()).toHaveText('All is well')
    // The same error on 3 devices in a day waits for the owner; Handled clears it until it happens again.
    const report = { message: 'TypeError: e2e stuck', at: 'https://x.example/TOUCH/assets/index.js:1:2', version: '2.0.177', platform: 'web' }
    for (const i of [1, 2, 3]) await owner.request.post(new URL('/api/error', site).href, { headers: { Authorization: 'Bearer ' + String(i).repeat(64) }, data: report })
    await owner.reload()
    await expect(owner.locator('.ob-need', { hasText: 'The game got stuck for 3 players' })).toBeVisible()
    await owner.locator('.ob-need', { hasText: 'The game got stuck' }).getByRole('button', { name: 'Details' }).click()
    const sheet = owner.getByRole('dialog', { name: 'Stuck for 3 players today' })
    await expect(sheet).toContainText('3 times on 3 devices')
    // The sheet follows a finger down and closes.
    await sheet.locator('header').evaluate(async header => {
      const at = (type: string, y: number) => header.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: 'touch', clientX: 100, clientY: y }))
      at('pointerdown', 100); for (let y = 120; y <= 420; y += 50) at('pointermove', y); at('pointerup', 420)
    })
    await expect(sheet).toBeHidden()
    await owner.locator('.ob-need', { hasText: 'The game got stuck' }).getByRole('button', { name: 'Details' }).click()
    await owner.getByRole('dialog').getByRole('button', { name: 'Handled' }).click()
    await expect(owner.locator('.ob-title').first()).toHaveText('All is well')
  } finally { await close() }
})
