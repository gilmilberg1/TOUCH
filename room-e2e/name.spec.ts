import { test, expect, type Page } from '@playwright/test'
import { named } from './names'
// The player's name: a basic filter for offensive names (the name step, Settings and the server) and a rename in Settings.
const site = 'http://127.0.0.1:4185/TOUCH/'
const api = 'http://127.0.0.1:4185/api/'
const token = (page: Page) => page.evaluate(() => localStorage.getItem('touch-match-token') || '')

test('the name step refuses an offensive name with a polite message, in English and Hebrew', async ({ browser }) => {
  for (const language of ['en', 'he'] as const) {
    const context = await browser.newContext({ storageState: { cookies: [], origins: [{ origin: 'http://127.0.0.1:4185', localStorage: [{ name: 'touch-welcome-seen', value: '1' }] }] } })
    const page = await context.newPage()
    await page.goto(site)
    const step = page.getByTestId('name-gate')
    if (language === 'he') await step.getByLabel('Language').selectOption('he')
    const field = step.getByLabel(language === 'he' ? 'שם השחקן' : 'Player name')
    await field.fill(language === 'he' ? 'בן זונה' : 'f.u.c.k')
    await expect(step.getByRole('alert')).toHaveText(language === 'he' ? 'השם הזה לא מתאים לשולחן. בחרו שם אחר.' : 'That name isn’t right for the table. Please choose another.')
    await step.getByRole('button').click()
    await expect(step).toBeVisible()
    // An ordinary name that only contains a bad word inside it is fine.
    await field.fill(language === 'he' ? 'כוכב' : 'Cassandra')
    await expect(step.getByRole('alert')).toHaveCount(0)
    await step.getByRole('button').click()
    await expect(step).toHaveCount(0)
    await context.close()
  }
})

test('a player from before the filter whose name is offensive is asked once for another name', async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('touch-profile', JSON.stringify({ name: 'Shithead', tag: '2468' })) } })
  await page.goto(site)
  const step = page.getByTestId('name-gate')
  await expect(step.getByLabel('Player name')).toHaveValue('')
  await step.getByLabel('Player name').fill('Noa')
  await step.getByRole('button', { name: 'Enter the club' }).click()
  await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('touch-profile') || 'null'))).toEqual({ name: 'Noa', tag: '2468' })
})

test('Settings › Player name: rename with the same rules, the tag stays, and the server keeps the new name', async ({ page }) => {
  await named(page, 'Dana')
  await page.goto(site)
  await page.getByRole('button', { name: 'Settings' }).click()
  const row = page.locator('.settings-row[data-page="name"]')
  await expect(row).toContainText(/Player name.*Dana#\d{4}/)
  const tag = (await row.textContent())!.match(/#(\d{4})/)![1]
  await row.click()
  const field = page.locator('.name-settings').getByLabel('Player name')
  await expect(field).toHaveValue('Dana')
  const save = page.getByRole('button', { name: 'Save name' })
  await expect(save).toBeDisabled()
  await field.fill('Big Whore')
  await expect(page.getByRole('alert')).toHaveText('That name isn’t right for the table. Please choose another.')
  await expect(save).toBeDisabled()
  await field.fill('player')
  await expect(page.getByRole('alert')).toHaveText('Choose a name, not “Player”.')
  await field.fill('  Dana   Levi ')
  await expect(page.locator('.name-settings .name-seat')).toContainText('Dana Levi#' + tag)
  const saved = page.waitForResponse(r => r.url().endsWith('/api/profile') && r.request().method() === 'POST')
  await save.click()
  expect((await saved).status()).toBe(200)
  await expect(page.getByRole('status')).toHaveText('Saved. Your next games use the new name.')
  await expect(field).toHaveValue('Dana Levi')
  await page.getByRole('button', { name: 'Back' }).click()
  await expect(row).toContainText('Dana Levi#' + tag)
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('touch-profile') || 'null'))).toEqual({ name: 'Dana Levi', tag })
  // The server refuses the same names directly, as with every profile it reads.
  const auth = { Authorization: 'Bearer ' + await token(page) }
  for (const [name, error] of [['שרמוטה', 'Choose another name'], ['x'.repeat(21), 'Invalid player name']]) {
    const res = await page.request.post(api + 'profile', { headers: auth, data: { profile: { name, tag } } })
    expect(res.status()).toBe(400)
    expect((await res.json()).error).toBe(error)
  }
  const search = await page.request.post(api + 'matchmaking', { headers: auth, data: { action: 'search', profile: { name: 'בן זונה', tag } } })
  expect(search.status()).toBe(400)
})

test('Settings › Player name in Hebrew', async ({ page }) => {
  await named(page, 'גיל')
  await page.goto(site)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('group', { name: 'Language' }).getByRole('button', { name: 'עברית' }).click()
  await page.locator('.settings-row[data-page="name"]').click()
  await expect(page.locator('.settings-page-head h3')).toHaveText('שם השחקן')
  const field = page.locator('.name-settings').getByLabel('שם השחקן')
  await field.fill('מניאק')
  await expect(page.getByRole('alert')).toHaveText('השם הזה לא מתאים לשולחן. בחרו שם אחר.')
  await field.fill('גילי')
  await page.getByRole('button', { name: 'שמירת השם' }).click()
  await expect(page.getByRole('status')).toHaveText('נשמר. המשחקים הבאים שלכם יופיעו בשם החדש.')
})
