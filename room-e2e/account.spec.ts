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

/** Plays Google's answer back the way the Android wrapper does when the browser returns to the app. */
const handBack=(c:string)=>{ const w=window as unknown as {touchGoogleCredential?:(c:string)=>void;touchPendingCredential?:string;touchCredentialArrived?:()=>void}
  if(w.touchGoogleCredential){w.touchGoogleCredential(c)}else{w.touchPendingCredential=c;if(w.touchCredentialArrived)w.touchCredentialArrived()} }
const SAVED_TOKEN='e'.repeat(64)
const stored=(p:import('@playwright/test').Page)=>p.evaluate(()=>({token:localStorage.getItem('touch-match-token'),profile:JSON.parse(localStorage.getItem('touch-profile')??'null')}))

/** The server's answers for a Google account that already has a saved player: first "exists", then "switched". */
async function savedAccount(page:import('@playwright/test').Page){
  const asked:{credential:string;adopt:boolean}[]=[]
  // The first answer waits until the test has seen the wait line (or 5 s), however slow the page is to open.
  let release=()=>{}
  const seen=new Promise<void>(r=>{ release=r; setTimeout(r,5000) })
  await page.route('**/api/account/google',async route=>{
    const body=JSON.parse(route.request().postData()!); asked.push(body)
    if(!body.adopt) await seen
    await route.fulfill({json:body.adopt?{status:'switched',token:SAVED_TOKEN,profile:{name:'Gil',tag:'4242'}}:{status:'exists'}})
  })
  return Object.assign(asked,{release:()=>release()})
}

test('in the Android app, an account with a saved player asks to switch, and Switch continues with that player',async({page})=>{
  await page.addInitScript(()=>{ (window as unknown as {TouchAndroid:object}).TouchAndroid={} })
  const asked=await savedAccount(page)
  await page.goto('http://127.0.0.1:4185/TOUCH/')
  await expect(page.getByRole('button',{name:'Settings'})).toBeVisible()
  await page.evaluate(handBack,'aaaa.bbbb.cccc')
  const account=page.getByTestId('account-page')
  await expect(account.getByRole('status').filter({hasText:'Checking with Google…'})).toBeVisible()
  asked.release()
  const ask=account.getByRole('alertdialog',{name:'Switch to your saved player?'})
  await expect(ask).toBeVisible()
  await expect(account.getByRole('button',{name:'Continue with Google'})).toHaveCount(0)
  if(process.env.SHOT) await page.screenshot({path:process.env.SHOT+'/app-switch.png'})
  // Switching saves the player and reloads the page.
  await Promise.all([page.waitForEvent('load'),ask.getByRole('button',{name:'Switch'}).click()])
  expect(await stored(page)).toEqual({token:SAVED_TOKEN,profile:{name:'Gil',tag:'4242'}})
  expect([...asked]).toEqual([{credential:'aaaa.bbbb.cccc',adopt:false},{credential:'aaaa.bbbb.cccc',adopt:true}])
})

test('a new install of the app: the welcome screen takes Google\'s answer itself and asks before switching',async({browser})=>{
  // A fresh device: no welcome answer and no player name yet.
  const context=await browser.newContext({storageState:{cookies:[],origins:[]}})
  try {
    const page=await context.newPage()
    await page.addInitScript(()=>{ (window as unknown as {TouchAndroid:object}).TouchAndroid={} })
    const asked=await savedAccount(page)
    await page.goto('http://127.0.0.1:4185/TOUCH/')
    const welcome=page.getByTestId('welcome-gate')
    await expect(welcome).toBeVisible()
    // The answer from Google (the account sheet, or the browser sign-in of an older app) reaches the welcome screen.
    await page.evaluate(handBack,'dddd.eeee.ffff')
    asked.release()
    // This server says nothing of the guest's progress, so the question is asked on the welcome screen itself.
    const ask=welcome.getByRole('alertdialog',{name:'Switch to your saved player?'})
    await expect(ask).toBeVisible()
    await Promise.all([page.waitForEvent('load'),ask.getByRole('button',{name:'Switch'}).click()])
    expect((await stored(page)).token).toBe(SAVED_TOKEN)
    expect(asked.map(a=>a.adopt)).toEqual([false,true])
  } finally { await context.close() }
})

test('the new app: Continue with Google opens Android\'s account sheet over the game, and a fresh guest goes straight to the saved player',async({page})=>{
  // An app with the account sheet: googleSignIn answers like the Android wrapper does (window.touchGoogleCredential).
  await page.addInitScript(()=>{ const w=window as unknown as Record<string,unknown>
    w.TouchAndroid={ googleSignIn:(id:string)=>{ (w as {asked?:string}).asked=id; setTimeout(()=>(w.touchGoogleCredential as (c:string)=>void)('gggg.hhhh.iiii'),300) } } })
  const asked:{credential:string;adopt:boolean}[]=[]
  await page.route('**/api/account/google',async route=>{
    const body=JSON.parse(route.request().postData()!); asked.push(body)
    await route.fulfill({json:body.adopt?{status:'switched',token:SAVED_TOKEN,profile:{name:'Gil',tag:'4242'}}:{status:'exists',progress:false}})
  })
  const browser:string[]=[]
  page.on('request',r=>{ if(r.url().includes('link-google.html')) browser.push(r.url()) })
  await page.goto('http://127.0.0.1:4185/TOUCH/')
  await page.getByRole('button',{name:'Settings'}).click()
  await page.getByRole('button',{name:/Account/}).click()
  // No question: nothing on this device would be left behind.
  await Promise.all([page.waitForEvent('load'),page.getByTestId('account-page').getByRole('button',{name:'Continue with Google'}).click()])
  expect(await stored(page)).toEqual({token:SAVED_TOKEN,profile:{name:'Gil',tag:'4242'}})
  expect([...asked]).toEqual([{credential:'gggg.hhhh.iiii',adopt:false},{credential:'gggg.hhhh.iiii',adopt:true}])
  expect(browser).toEqual([])
})

test('the new app: a closed account sheet stays on the page; a sheet that cannot open falls back to the browser sign-in',async({page})=>{
  await page.addInitScript(()=>{ const w=window as unknown as Record<string,unknown>
    w.TouchAndroid={ googleSignIn:()=>{ const why=String(localStorage.getItem('sheet')); setTimeout(()=>(w.touchGoogleFailed as (why:string)=>void)(why),100) } } })
  await page.route('**/link-google.html',route=>route.fulfill({contentType:'text/html',body:'<title>browser sign-in</title>'}))
  await page.goto('http://127.0.0.1:4185/TOUCH/')
  await page.evaluate(()=>localStorage.setItem('sheet','cancelled'))
  await page.getByRole('button',{name:'Settings'}).click()
  await page.getByRole('button',{name:/Account/}).click()
  const google=page.getByTestId('account-page').getByRole('button',{name:'Continue with Google'})
  await google.click()
  await expect(google).toBeEnabled()
  await expect(page).toHaveURL(/127\.0\.0\.1:4185\/TOUCH\//)
  await page.evaluate(()=>localStorage.setItem('sheet','error'))
  await google.click()
  await expect(page).toHaveTitle('browser sign-in')
})

test('a guest who already has games is still asked before switching',async({page})=>{
  await page.addInitScript(()=>{ (window as unknown as {TouchAndroid:object}).TouchAndroid={}
    localStorage.setItem('touch-stats-v1',JSON.stringify({easy:{played:2,wins:1,losses:1,draws:0,bestSeconds:90,streak:0,bestStreak:1}})) })
  await page.route('**/api/account/google',route=>route.fulfill({json:{status:'exists',progress:false}}))
  await page.goto('http://127.0.0.1:4185/TOUCH/')
  await expect(page.getByRole('button',{name:'Settings'})).toBeVisible()
  await page.evaluate(handBack,'jjjj.kkkk.llll')
  await expect(page.getByTestId('account-page').getByRole('alertdialog',{name:'Switch to your saved player?'})).toBeVisible()
})
