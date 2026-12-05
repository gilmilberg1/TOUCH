import {test,expect} from '@playwright/test'
import {listMoves,type Slot} from '../src/engine'
import type {Screen} from '../src/ui/session'
test('a spectator watches a friend table, and a TOUCH call against a human opens the proof',async({browser})=>{
  const clients=await Promise.all([0,1,2].map(()=>browser.newContext({viewport:{width:390,height:844},hasTouch:true})))
  try {
    const [host,friend,viewer]=await Promise.all(clients.map(c=>c.newPage()))
    await host.goto('http://127.0.0.1:4185/TOUCH/')
    await host.getByRole('button',{name:'Play with a friend'}).click()
    await host.getByLabel('Player name').fill('Gil')
    await host.getByRole('button',{name:'Open the table'}).click()
    await host.waitForURL(/#room=[a-f0-9]{32}$/)
    const id=host.url().split('=').pop()!
    await friend.goto(host.url())
    await friend.getByLabel('Your name (optional)').fill('Dana')
    await friend.getByRole('button',{name:'Join the game'}).click()
    await expect(friend.locator('.seat').last()).toHaveAccessibleName('Me')
    // Anyone with the watch link sees the public table, without a seat.
    await viewer.goto('http://127.0.0.1:4185/TOUCH/#watch='+id)
    await expect(viewer.getByRole('status')).toContainText(/Watching · Gil#\d{4} vs Dana#\d{4}/)
    await expect(viewer.locator('.surface')).toBeVisible()
    await expect(viewer.getByRole('button',{name:'Call TOUCH'})).toHaveCount(0)
    const state=await host.evaluate(async room=>{
      const seat=JSON.parse(localStorage.getItem('touch-seat-'+room)!)
      return (await (await fetch('/api/rooms/'+room+'/state',{headers:{Authorization:'Bearer '+seat.token}})).json()).view
    },id) as Screen
    const index=state.position.active
    const actor=[host,friend][index],peer=[friend,host][index]
    const slot=(s:Slot)=>s.kind+'-'+('player' in s?s.player:s.index)
    // One decision by the player to act: a reserve placement, or else a draw.
    const move=listMoves(state.position).find(m=>m.from.kind==='reserve')
    if (move) {
      await actor.locator('[data-source="'+slot(move.from)+'"]').click()
      await actor.locator('[data-slot="'+slot(move.to)+'"]').last().click()
    } else await actor.locator('[data-stock="'+index+'"]').click()
    const call=peer.getByRole('button',{name:'Call TOUCH'})
    await expect(call).toBeEnabled()
    await call.click()
    await expect(peer.locator('footer.proof')).toBeVisible()
    // The player the call is on cannot miss it: a big alarm in the middle of the table.
    await expect(actor.getByRole('alert')).toContainText(/TOUCH!.*called TOUCH on you!/)
    await expect(actor.getByRole('alert')).toBeHidden({timeout:5000})
    await expect(peer.getByRole('status')).toContainText('TOUCH proof')
    await expect(peer.getByRole('button',{name:'Submit proof'})).toBeVisible()
    await expect(viewer.getByRole('status')).toContainText('TOUCH proof')
  } finally {await Promise.all(clients.map(c=>c.close()))}
})
test('the lobby lists live games, and a friend table is not among them',async({page})=>{
  await page.goto('http://127.0.0.1:4185/TOUCH/')
  await page.getByRole('button',{name:'Live games'}).click()
  await expect(page.getByRole('dialog',{name:'Live games'})).toContainText('No games right now')
})
