import {test,expect} from '@playwright/test'
import {listMoves,type Slot} from '../src/engine'
import type {Screen} from '../src/ui/session'
test('invitation, opposite seats, shared play, disconnect and return',async({browser})=>{
  const clients=await Promise.all([0,1,2].map(()=>browser.newContext({viewport:{width:390,height:844},hasTouch:true})))
  try {
    const [host,friend,third]=await Promise.all(clients.map(c=>c.newPage()))
    await host.goto('http://127.0.0.1:4185/TOUCH/')
    await host.getByRole('button',{name:'Settings'}).click()
    await host.getByRole('group',{name:'Language'}).getByRole('button',{name:'עברית'}).click()
    await host.getByRole('button',{name:'סגירת החלון'}).click()
    await host.getByRole('button',{name:'משחק עם חבר'}).click()
    await host.getByLabel('שם השחקן').fill('Gil')
    await host.getByRole('button',{name:'פתיחת השולחן'}).click()
    // The invitation link is the host's room address (shared through the share sheet or copied).
    await host.waitForURL(/#room=[a-f0-9]{32}$/)
    const invite=host.url()
    await friend.goto(invite)
    await expect(friend.getByRole('heading',{name:'Gil is waiting for you at the table'})).toBeVisible()
    await friend.getByRole('button',{name:'Join the game'}).click()
    await expect(host.locator('.seat').last()).toHaveAccessibleName('אני')
    await expect(friend.locator('.seat').last()).toHaveAccessibleName('Me')
    await third.goto(invite)
    await expect(third.getByRole('heading',{name:'This table is already full'})).toBeVisible()
    await expect(third.getByRole('button',{name:'Join the game'})).toHaveCount(0)
    const id=invite.split('=').pop()!
    async function snapshot() {
      return await host.evaluate(async room=>{
        const seat=JSON.parse(localStorage.getItem('touch-seat-'+room)!)
        return (await (await fetch('/api/rooms/'+room+'/state',{headers:{Authorization:'Bearer '+seat.token}})).json()).view
      },id) as Screen
    }
    let state=await snapshot()
    const index=state.position.active
    const actor=[host,friend][index],peer=[friend,host][index]
    const slot=(s:Slot)=>s.kind+'-'+('player' in s?s.player:s.index)
    // Clear the exposed reserve gate by playing the legal moves via the board.
    for (let i=0;i<14;i++) {
      const move=listMoves(state.position).find(m=>m.from.kind==='reserve')
      if (!move) break
      const old=state.position.players[index].reserve
      await actor.locator('[data-source="'+slot(move.from)+'"]').click()
      await actor.locator('[data-slot="'+slot(move.to)+'"]').last().click()
      await expect.poll(async()=>(await snapshot()).position.players[index].reserve).not.toBe(old)
      state=await snapshot()
    }
    await actor.locator('[data-stock="'+index+'"]').click()
    await expect(peer.locator('[data-source="drawn-'+index+'"]')).toBeVisible()
    await clients[1-index].setOffline(true)
    await actor.getByRole('button',{name:index===0?'זריקה':'Discard',exact:true}).click()
    await clients[1-index].setOffline(false)
    await peer.reload()
    await expect(peer.locator('.active-seat')).toHaveAccessibleName(index===0?'Me':'אני')
    await expect(actor.locator('.active-seat')).toHaveAccessibleName(index===0?'שותף':/^Gil#\d{4}$/)
  } finally {await Promise.all(clients.map(c=>c.close()))}
})
