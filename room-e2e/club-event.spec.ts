import { test, expect, type Page } from '@playwright/test'
import { named } from './names'
// Tables on port 4186 are dealt one move from the first seat's win; its owner key is set in playwright.rooms.config.ts.
const site = 'http://127.0.0.1:4186/TOUCH/'
const KEY = 'e2e-owner-key'

test('the owner schedules an event; two players register, are drawn into different groups with bots, and play', async ({ browser }) => {
  test.setTimeout(90000)
  const contexts = await Promise.all([0, 1, 2].map(() => browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })))
  for (const context of contexts) await context.addInitScript(() => localStorage.setItem('touch-tutorial-complete', '1'))
  try {
    const [owner, gil, dana] = await Promise.all(contexts.map(c => c.newPage()))
    // The owner's admin: refused without the key, then schedules from the form (quick time, hidden bot label) and cancels.
    await owner.goto(site + '#admin')
    await owner.getByLabel('Admin key').fill('wrong')
    await owner.getByRole('button', { name: 'Enter' }).click()
    await expect(owner.getByRole('status')).toHaveText('Wrong admin key.')
    await owner.getByLabel('Admin key').fill(KEY)
    await owner.getByRole('button', { name: 'Enter' }).click()
    await owner.locator('.ob-nav').getByRole('button', { name: 'Events', exact: true }).click()
    await owner.getByRole('button', { name: 'New event', exact: true }).click()
    await owner.locator('.adm-theme', { hasText: 'Ivory Classic' }).click()
    await owner.getByRole('button', { name: 'In 1 hour' }).click()
    await owner.getByRole('radio', { name: '16 · 4 groups' }).click()
    await owner.getByRole('button', { name: /bots, clock and visibility/i }).click()
    await owner.locator('.adm-toggle', { hasText: 'Show the "BOT" label to players' }).click()
    await owner.getByRole('button', { name: 'Schedule event' }).click()
    await expect(owner.locator('.adm-toast').last()).toContainText('Event scheduled')
    const listed = owner.locator('.adm-event')
    await expect(listed).toHaveCount(1)
    await expect(listed).toContainText('Ivory Classic')
    await expect(listed).toContainText('16 players')
    await expect(listed).toContainText('bots unmarked')
    await listed.getByRole('button', { name: 'Cancel' }).click()
    await owner.getByRole('dialog').getByRole('button', { name: 'Cancel event' }).click()
    await expect(owner.locator('.adm-event')).toHaveCount(0)
    // An event of eight that starts in a few seconds (the form takes whole minutes, the API any time).
    const now = Date.now()
    const scheduled = await owner.request.post(new URL('/api/admin/events', site).href, {
      headers: { Authorization: 'Bearer ' + KEY }, data: { theme: 'sapphire', size: 8, starts: now + 16_000 } })
    expect(scheduled.ok()).toBe(true)
    // The Club leads with the event's poster: its name, the countdown, the prize and the seats.
    await gil.goto(site)
    await gil.locator('.lobby-nav [data-tab="club"]').click()
    const poster = gil.locator('.event-poster.theme-sapphire')
    await expect(poster.getByRole('heading', { name: 'Sapphire Cup' })).toBeVisible()
    await expect(poster.getByRole('timer')).toHaveAccessibleName(/^Registration closes in 0:\d\d$/)
    await expect(poster).toContainText('Zellige')
    await expect(poster).toContainText('0/8 registered')
    await expect(poster.getByRole('button', { name: 'Register' })).toBeVisible()
    // The picture of the next event shows only while no event is set.
    await expect(gil.locator('.next-event')).toHaveCount(0)

    for (const [page, name] of [[gil, 'Gil'], [dana, 'Dana']] as [Page, string][]) {
      await named(page, name)
      await page.goto(site)
      await page.getByRole('button', { name: /^Event · Sapphire Cup · Registration closes in 0:\d\d$/ }).click()
      await page.waitForURL(/#event=[a-f0-9]{24}$/)
      // Before closing nobody sees a group: the seats are empty until the draw.
      await expect(page.locator('.event-group')).toHaveCount(2)
      await expect(page.locator('.event-group').first()).toContainText('Seat A1')
      await page.getByRole('button', { name: 'Reserve my seat' }).click()
      await expect(page.getByRole('heading', { name: 'Your seat is reserved' })).toBeVisible()
    }
    await expect(dana.getByText('2 of 8 registered')).toBeVisible()
    // At the start the groups are drawn: one player in each, six bots fill the rest.
    for (const page of [gil, dana]) await expect(page.getByRole('heading', { name: 'Your match is ready' })).toBeVisible({ timeout: 25000 })
    const groups = gil.locator('.event-group')
    await expect(groups.nth(0).locator('tbody tr')).toHaveCount(4)
    await expect(gil.locator('.event-group tbody small', { hasText: 'BOT' })).toHaveCount(6)
    const gilGroup = await groups.nth(0).textContent().then(text => text!.includes('Gil') ? 0 : 1)
    await expect(groups.nth(1 - gilGroup)).toContainText('Dana')
    await expect(groups.nth(1 - gilGroup)).not.toContainText('Gil')
    // Each group lists its matches; Gil watches Dana's live match from her group and returns to the event.
    await expect(groups.nth(gilGroup).locator('.group-games li')).toHaveCount(6)
    await groups.nth(1 - gilGroup).getByRole('button', { name: /^Watch: .*Dana/ }).click()
    await gil.waitForURL(/#watch=[a-f0-9]{32}$/)
    await expect(gil.getByText(/Watching/).first()).toBeVisible()
    await gil.getByRole('button', { name: 'Leave' }).click()
    await gil.waitForURL(/#event=[a-f0-9]{24}$/)
    // Gil plays a bot and wins with the one move the test deal leaves; the table returns to the event.
    await gil.getByRole('button', { name: 'Play your match' }).click()
    await gil.waitForURL(/#room=[a-f0-9]{32}$/)
    await expect(gil.locator('[data-source="reserve-0"]')).toBeVisible()
    await gil.locator('[data-source="reserve-0"]').click()
    await gil.locator('[data-slot="foundation-0"]').last().click()
    await gil.getByRole('button', { name: 'Back to the tournament' }).click()
    await gil.waitForURL(/#event=[a-f0-9]{24}$/)
    await expect(gil.locator('.event-group tr.me .pts')).toHaveText('3')
  } finally { await Promise.all(contexts.map(c => c.close())) }
})
