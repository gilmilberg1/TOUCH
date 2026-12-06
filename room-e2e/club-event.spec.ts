import { test, expect } from '@playwright/test'
test('enter a scheduled event, follow the groups and bracket, win the final and equip its deck',async ({page})=>{
  test.setTimeout(100000)
  const site='http://127.0.0.1:4186/TOUCH/'
  // Start with enough time for the first browser navigation before registration closes.
  const initial = await (await page.request.get(new URL('/api/club-event', site).href, {headers:{Authorization:'Bearer '+'f'.repeat(64)}})).json()
  if (initial.starts - initial.now < 5000) await new Promise(resolve=>setTimeout(resolve,initial.starts-initial.now+100))
  await page.goto(site)
  // The lobby medallion counts down to the next heat.
  await expect(page.getByRole('button',{name:/^Event · .+ · Registration closes in \d:\d\d$/})).toBeVisible()
  await page.getByRole('button',{name:/^Event · /}).click()
  const register=page.getByRole('button',{name:'Reserve my seat'})
  if (await page.getByRole('heading',{name:'Registration has closed'}).isVisible())
    await page.getByRole('button',{name:'Next event'}).click()
  await expect(page.getByRole('timer')).toBeVisible()
  await expect(page.locator('.event-group')).toHaveCount(2)
  await expect(page.locator('.event-group').first().locator('tbody tr').first()).toContainText('Your seat')
  await register.click()
  await expect(page.getByRole('heading',{name:'Your seat is reserved'})).toBeVisible()
  const theme = await page.locator('.club-event').getAttribute('data-theme')
  const names = {midnight:['Midnight Cup','laurel'],phoenix:['Phoenix Trophy','phoenix'],ivory:['Ivory Classic','ivory']}[theme!]!
  await expect(page.getByRole('heading',{name:names[0],level:1})).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading',{name:'Semifinals'})).toBeVisible({timeout:65000})
  // The group stage has been played: the player tops group A and both group winners advance.
  await expect(page.locator('.event-group').first().locator('tbody tr').first()).toContainText('Me')
  await expect(page.locator('.event-group').first().locator('tbody tr').first().locator('.pts')).not.toHaveText('0')
  const reserve=page.locator('[data-source="reserve-0"]')
  await expect(reserve).toBeVisible({timeout:12000})
  await expect(page.getByText(names[0] + ' · Final')).toBeVisible()
  await reserve.click()
  await page.locator('[data-slot="foundation-0"]').last().click()
  await expect(page.getByRole('heading',{name:'You won the ' + names[0]})).toBeVisible()
  await expect(page.locator('.bracket-champion.crowned')).toContainText('Me')
  await page.getByRole('button',{name:'Use this deck'}).click()
  await page.getByRole('button',{name:'Lobby'}).click()
  // The event already showed its deck, so the lobby does not reveal it again.
  await expect(page.getByRole('dialog',{name:/./})).toHaveCount(0)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(new RegExp('back-' + names[1]))
})
