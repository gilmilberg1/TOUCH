import {test,expect,type Page} from '@playwright/test'
// Tables on port 4186 are dealt one move from the first seat's win (see playwright.rooms.config.ts).
const nearWin='http://127.0.0.1:4186/TOUCH/'

async function seatOf(page:Page) {
  return await page.evaluate(async()=>{
    const id=location.hash.slice(6)
    const seat=JSON.parse(localStorage.getItem('touch-seat-'+id)!)
    return (await (await fetch('/api/rooms/'+id+'/state',{headers:{Authorization:'Bearer '+seat.token}})).json()).self as number
  })
}

test('a private knockout: invite by link, start, play the final, crown the champion',async({browser})=>{
  const contexts=await Promise.all([0,1].map(()=>browser.newContext({viewport:{width:390,height:844},hasTouch:true})))
  for (const context of contexts) await context.addInitScript(()=>localStorage.setItem('touch-tutorial-complete','1'))
  try {
    const [gil,dana]=await Promise.all(contexts.map(c=>c.newPage()))
    await gil.goto(nearWin)
    await gil.locator('.lobby-nav [data-tab="club"]').click()
    // The club's card says a private tournament does not touch the online rating.
    await expect(gil.locator('.club-cup')).toContainText('Does not affect your online rating.')
    await gil.locator('.club-cup').getByRole('button',{name:'Create a tournament'}).click()
    const sheet=gil.getByRole('dialog',{name:'Private tournament'})
    await sheet.getByLabel('Player name').fill('Gil')
    await sheet.getByRole('button',{name:'Knockout'}).click()
    await sheet.getByRole('button',{name:'Create tournament'}).click()
    await gil.waitForURL(/#tournament=[a-f0-9]{32}$/)
    await expect(gil.getByRole('heading',{name:'Invite your friends'})).toBeVisible()
    // The host cannot start alone.
    await expect(gil.getByRole('button',{name:'Start the tournament'})).toBeDisabled()
    // A friend opens the invitation link, sees who invites, and joins.
    await dana.goto(gil.url())
    await expect(dana.getByRole('heading',{name:'Gil invites you to a tournament'})).toBeVisible()
    await dana.getByLabel('Player name').fill('Dana')
    await dana.getByRole('button',{name:'Join the tournament'}).click()
    await expect(dana.getByText('Waiting for the organizer to start.')).toBeVisible()
    await expect(gil.getByRole('list',{name:'Players'})).toContainText(/Dana#\d{4}/)
    await gil.getByRole('button',{name:'Start the tournament'}).click()
    // Two players: one match, the final, for both of them.
    for (const page of [gil,dana]) {
      await expect(page.getByRole('heading',{name:'The tournament is on'})).toBeVisible()
      await expect(page.getByRole('heading',{name:'Final'})).toBeVisible()
      await page.getByRole('button',{name:/Play your match/}).click()
      await page.waitForURL(/#room=[a-f0-9]{32}$/)
    }
    // A tournament match is not a live game in the lobby's list.
    const games=(await (await gil.request.get(nearWin.replace('/TOUCH/','/api/live'))).json()).games as {id:string}[]
    expect(games.map(g=>g.id)).not.toContain(gil.url().split('=').pop())
    const winner=(await seatOf(gil))===0?gil:dana
    const loser=winner===gil?dana:gil
    await expect(winner.locator('[data-source="reserve-0"]')).toBeVisible()
    await winner.locator('[data-source="reserve-0"]').click()
    await winner.locator('[data-slot="foundation-0"]').last().click()
    // One round per match: no rematch, only the way back to the tournament.
    for (const page of [winner,loser]) {
      await expect(page.getByRole('button',{name:'Back to the tournament'})).toBeVisible()
      await expect(page.getByRole('button',{name:/Play again|Another round/})).toHaveCount(0)
    }
    await winner.getByRole('button',{name:'Back to the tournament'}).click()
    await winner.waitForURL(/#tournament=[a-f0-9]{32}$/)
    const name=winner===gil?'Gil':'Dana'
    await expect(winner.getByRole('heading',{level:1})).toContainText(new RegExp(name+'#\\d{4} wins the tournament'))
  } finally {await Promise.all(contexts.map(c=>c.close()))}
})
