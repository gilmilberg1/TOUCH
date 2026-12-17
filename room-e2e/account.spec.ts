import { readFileSync } from 'node:fs'
import {test,expect} from '@playwright/test'
test('account page: a guest sees the Google option, and can delete their player for good',async({page})=>{
  await page.goto('http://127.0.0.1:4185/TOUCH/')
  // The server offers Google sign-in only with a client id and an account secret.
  const config=await (await page.request.get('http://127.0.0.1:4185/api/config')).json()
  expect(config.account).toEqual({google:'e2e.apps.googleusercontent.com'})
  expect(config.version).toBe(JSON.parse(readFileSync('package.json','utf8')).version)
  await page.getByRole('button',{name:'Settings'}).click()
  await page.getByRole('button',{name:/Account/}).click()
  const account=page.getByTestId('account-page')
  await expect(account.locator('.account-state')).toHaveAttribute('data-state','guest')
  await expect(account).toContainText('Guest player')
  await expect(account).toContainText('We keep no email or picture from Google. Your first name names your player.')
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

test('in the Android app the sign-in opens in the browser page, and the page is served with the game',async({page})=>{
  await page.addInitScript(()=>{ (window as unknown as {TouchAndroid:object}).TouchAndroid={} })
  await page.goto('http://127.0.0.1:4185/TOUCH/')
  await page.getByRole('button',{name:'Settings'}).click()
  await page.getByRole('button',{name:/Account/}).click()
  const account=page.getByTestId('account-page')
  await expect(account.getByRole('button',{name:'Continue with Google'})).toBeVisible()
  await expect(account.locator('.account-google')).toHaveCount(0)
  const link=await page.request.get('http://127.0.0.1:4185/TOUCH/link-google.html')
  expect(link.status()).toBe(200)
  expect(await link.text()).toContain('#Intent;scheme=touchgoogle;package=io.github.gilmilberg1.touch;end')
})

test('in the Android app, Google\'s answer from the browser opens the account page and reaches the server',async({page})=>{
  await page.addInitScript(()=>{ (window as unknown as {TouchAndroid:object}).TouchAndroid={} })
  await page.goto('http://127.0.0.1:4185/TOUCH/')
  await expect(page.getByRole('button',{name:'Settings'})).toBeVisible()
  const sent=page.waitForRequest(r=>r.url().endsWith('/api/account/google')&&r.method()==='POST')
  // The same script the Android wrapper runs when the browser hands the answer back.
  await page.evaluate(c=>{ const w=window as unknown as {touchGoogleCredential?:(c:string)=>void;touchPendingCredential?:string;touchCredentialArrived?:()=>void}
    if(w.touchGoogleCredential){w.touchGoogleCredential(c)}else{w.touchPendingCredential=c;if(w.touchCredentialArrived)w.touchCredentialArrived()} },'aaaa.bbbb.cccc')
  await expect(page.getByTestId('account-page')).toBeVisible()
  expect(JSON.parse((await sent).postData()!)).toEqual({credential:'aaaa.bbbb.cccc',adopt:false})
  // A made-up token is refused by the server, and the page says so.
  await expect(page.getByTestId('account-page').locator('.account-message')).toContainText('Google sign-in failed')
})
