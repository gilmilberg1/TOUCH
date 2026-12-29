import {test,expect,type Browser,type Page} from '@playwright/test'
import { named } from './names'

// Tables on port 4186 are dealt one move from the host's win (see playwright.rooms.config.ts).
const nearWin='http://127.0.0.1:4186/TOUCH/'
const regular='http://127.0.0.1:4185/TOUCH/'

async function clients(browser:Browser,count:number) {
  const contexts=await Promise.all(Array.from({length:count},()=>browser.newContext({viewport:{width:390,height:844},hasTouch:true})))
  for (const context of contexts) await context.addInitScript(()=>localStorage.setItem('touch-tutorial-complete','1'))
  return {contexts,pages:await Promise.all(contexts.map(c=>c.newPage()))}
}
async function search(page:Page,base:string,name:string) {
  await named(page,name)
  await page.goto(base)
  await page.getByRole('button',{name:'Find a player'}).click()
}
async function room(page:Page) {
  return await page.evaluate(async()=>{
    const id=location.hash.slice(6)
    const seat=JSON.parse(localStorage.getItem('touch-seat-'+id)!)
    return await (await fetch('/api/rooms/'+id+'/state',{headers:{Authorization:'Bearer '+seat.token}})).json()
  }) as {round:number;score:{wins:[number,number];draws:number};rematch:[boolean,boolean]}
}
async function win(page:Page) {
  await page.locator('[data-source="reserve-0"]').click()
  await page.locator('[data-slot="foundation-0"]').last().click()
}

test('practice while searching, accept together, then another round counted once',async({browser})=>{
  const {contexts,pages:[gil,dana]}=await clients(browser,2)
  try {
    await search(gil,nearWin,'Gil')
    await expect(gil.getByRole('heading',{name:'Finding a player'})).toBeVisible()
    await gil.getByRole('button',{name:'Play the computer meanwhile'}).click()
    await expect(gil.locator('.practice-search')).toContainText('Looking for a player…')
    await expect(gil.locator('[data-slot="foundation-0"]').last()).toBeVisible()
    await search(dana,nearWin,'Dana')
    // Dana sees the invitation in the waiting room; Gil sees it above the practice game.
    await expect(dana.getByRole('heading',{name:'Gil is ready to play'})).toBeVisible()
    const invitation=gil.getByRole('alertdialog')
    await expect(invitation).toContainText('Dana')
    await dana.getByRole('button',{name:'Play Gil'}).click()
    await expect(dana.getByRole('heading',{name:'Waiting for Gil…'})).toBeVisible()
    await invitation.getByRole('button',{name:'Play Dana'}).click()
    // The practice game was never saved over the player's own game.
    expect(await gil.evaluate(()=>localStorage.getItem('touch-saved-game-v1'))).toBeNull()
    await expect(gil.locator('.seat').last()).toHaveAccessibleName('Me')
    await expect(dana.locator('.seat').first()).toHaveAccessibleName(/^Gil#\d{4}$/)
    expect(gil.url()).toBe(dana.url())

    await win(gil)
    await expect(gil.getByRole('heading',{name:'You win'})).toBeVisible()
    await expect(dana.getByRole('heading',{name:'Gil wins'})).toBeVisible()
    // A "Find a player" table is rated: everyone starts at 1200, and both see the change.
    await expect(gil.locator('.round-rating')).toContainText('Rating 1220 +20')
    await expect(dana.locator('.round-rating')).toContainText('Rating 1180 −20')
    const again=gil.getByRole('button',{name:'Another round with Dana?'})
    await again.dblclick()
    await expect(gil.getByRole('button',{name:'Waiting for Dana…'})).toBeDisabled()
    // A refresh keeps the request and the score; nothing is counted twice.
    await dana.reload()
    await expect(dana.getByRole('status').filter({hasText:'Gil wants another round'})).toBeVisible()
    await dana.getByRole('button',{name:'Play again'}).click()
    await expect(gil.locator('.round-end')).toHaveCount(0)
    await expect(dana.locator('.round-end')).toHaveCount(0)
    expect(await room(gil)).toMatchObject({round:2,score:{wins:[1,0],draws:0},rematch:[false,false]})
    // Round two: the score carries over and grows by one.
    await win(gil)
    await expect(dana.locator('.round-score')).toContainText('Score at this table: Dana 0, Gil 2')
    // The favourite gains less from the second win (1220 against 1180).
    await expect(gil.locator('.round-rating')).toContainText('Rating 1238 +18')
    // Progress shows the rating, the place and the leaderboard.
    const lobby=await contexts[0].newPage()
    await lobby.goto(nearWin)
    // The first round won against a real player opened the Aurora card back; its TOUCH envelope waits in Rewards.
    const packs=await lobby.evaluate(()=>JSON.parse(localStorage.getItem('touch-packs-v1')??'[]'))
    expect(packs.some((p: { seal: string; items: string[] })=>p.seal==='envelope'&&p.items.includes('back:aurora'))).toBe(true)
    await expect(lobby.getByRole('dialog',{name:'Aurora'})).toHaveCount(0)
    // The first win also offers a wave back as a gift (store review, 2.0.169); "Later" puts it off for this visit.
    await lobby.getByRole('dialog',{name:'Choose a card back as a gift'}).getByRole('button',{name:'Later'}).click()
    await lobby.locator('.lobby-nav [data-tab="progress"]').click()
    const sheet=lobby.locator('.progress-page')
    await expect(sheet.locator('.rating-mine')).toContainText(/1238.*New.*Place \d+ · Wins 2 · Losses 0 · Draws 0/)
    await expect(sheet.getByRole('list',{name:'Leaderboard'})).toContainText(/Gil#\d{4}New1238/)
  } finally { await Promise.all(contexts.map(c=>c.close())) }
})

test('a declined invitation returns the other player to the search, and cancelling leaves no ghost',async({browser})=>{
  const {contexts,pages:[gil,dana,noa]}=await clients(browser,3)
  try {
    await search(gil,regular,'Gil')
    await search(dana,regular,'Dana')
    await expect(dana.getByRole('heading',{name:'Gil is ready to play'})).toBeVisible()
    await dana.getByRole('button',{name:'Not now'}).click()
    await expect(dana.getByRole('heading',{name:'Search paused'})).toBeVisible()
    await expect(gil.getByRole('status').filter({hasText:'Dana declined. Still looking…'})).toBeVisible()
    // Gil cancels; Dana searches again and must not be paired with Gil's old search.
    await gil.getByRole('button',{name:'Cancel search'}).click()
    await expect(gil.getByRole('button',{name:'Find a player'})).toBeVisible()
    await dana.getByRole('button',{name:'Search again'}).click()
    await expect(dana.getByRole('heading',{name:'Finding a player'})).toBeVisible()
    await dana.waitForTimeout(2500)
    await expect(dana.getByRole('heading',{name:'Finding a player'})).toBeVisible()
    await search(noa,regular,'Noa')
    await expect(noa.getByRole('heading',{name:'Dana is ready to play'})).toBeVisible()
  } finally { await Promise.all(contexts.map(c=>c.close())) }
})

test('a friend opens the invitation on a phone browser, and the host sees when the friend leaves',async({browser})=>{
  const {contexts,pages:[gil,noa,late]}=await clients(browser,3)
  try {
    await named(gil,'Gil')
    await gil.goto(nearWin)
    await gil.getByRole('button',{name:'Play with a friend'}).click()
    await expect(gil.getByRole('heading',{name:'Invite a friend to your table'})).toBeVisible()
    await gil.waitForURL(/#room=[a-f0-9]{32}$/)
    await named(noa,'Noa')
    await noa.goto(gil.url())
    await expect(noa.getByRole('heading',{name:'Gil is waiting for you at the table'})).toBeVisible()
    await noa.getByRole('button',{name:'Join the game'}).click()
    await expect(gil.getByRole('heading',{name:'Noa sat down at the table'})).toBeVisible()
    await expect(gil.locator('.seat').first()).toHaveAccessibleName(/^Noa#\d{4}$/)
    await late.goto(gil.url())
    await expect(late.getByRole('heading',{name:'This table is already full'})).toBeVisible()
    await win(gil)
    await expect(noa.getByRole('heading',{name:'Gil wins'})).toBeVisible()
    await noa.locator('.round-end').getByRole('button',{name:'Leave table'}).click()
    await expect(noa.getByRole('button',{name:'Find a player'})).toBeVisible()
    await expect(gil.getByRole('status').filter({hasText:'Noa left the table'})).toBeVisible()
    await expect(gil.getByRole('button',{name:'Find another player'})).toBeVisible()
    await expect(gil.getByRole('button',{name:'Another round with Noa?'})).toHaveCount(0)
  } finally { await Promise.all(contexts.map(c=>c.close())) }
})
