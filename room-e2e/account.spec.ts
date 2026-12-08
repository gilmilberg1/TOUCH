import {test,expect} from '@playwright/test'
test('account page: a guest sees the Google option, and can delete their player for good',async({page})=>{
  await page.goto('http://127.0.0.1:4185/TOUCH/')
  // The server offers Google sign-in only with a client id and an account secret.
  expect((await (await page.request.get('http://127.0.0.1:4185/api/config')).json()).account).toEqual({google:'e2e.apps.googleusercontent.com'})
  await page.getByRole('button',{name:'Settings'}).click()
  await page.getByRole('button',{name:/Account/}).click()
  const account=page.getByTestId('account-page')
  await expect(account.locator('.account-state')).toHaveAttribute('data-state','guest')
  await expect(account).toContainText('Guest player')
  await expect(account).toContainText('We keep no email, name or picture from Google.')
  await expect(account.locator('.account-google')).toHaveCount(1)
  const before=await page.evaluate(()=>localStorage.getItem('touch-match-token'))
  expect(before).toMatch(/^[a-f0-9]{64}$/)
  await account.getByRole('button',{name:'Delete my player and data'}).click()
  await expect(account).toContainText('This cannot be undone.')
  await Promise.all([page.waitForEvent('load'),account.getByRole('button',{name:'Delete for good'}).click()])
  // The device starts again as a new guest; the old player is gone from the server.
  await expect.poll(()=>page.evaluate(()=>localStorage.getItem('touch-match-token'))).not.toBe(before)
  const status=await page.request.get('http://127.0.0.1:4185/api/account',{headers:{Authorization:'Bearer '+before}})
  expect(await status.json()).toEqual({linked:false,provider:null})
})
