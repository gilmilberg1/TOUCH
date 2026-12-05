import {test,expect,type Page} from '@playwright/test'
import {canMove,listMoves,type Move,type Slot} from '../src/engine'
import type {Screen} from '../src/ui/session'

// The online table should answer a tap at once, without waiting for the server's round trip.
test('online placements land at once and impossible ones are refused without the server',async({browser})=>{
  const clients=await Promise.all([0,1].map(()=>browser.newContext({viewport:{width:390,height:844},hasTouch:true})))
  try {
    const [host,friend]=await Promise.all(clients.map(c=>c.newPage()))
    await host.goto('http://127.0.0.1:4185/TOUCH/')
    // The lobby's four round actions carry short labels; their full names stay for assistive technology.
    await expect(host.locator('.entry-actions .round-label')).toHaveText(['Find a player','With a friend','Computer','Learn'])
    await expect(host.getByRole('button',{name:'Play against the computer'})).toBeVisible()
    await host.getByRole('button',{name:'Play with a friend'}).click()
    await host.getByLabel('Player name').fill('Gil')
    await host.getByRole('button',{name:'Open the table'}).click()
    await host.waitForURL(/#room=[a-f0-9]{32}$/)
    const id=host.url().split('=').pop()!
    await friend.goto(host.url())
    await friend.getByRole('button',{name:'Join the game'}).click()
    await expect(friend.locator('.seat').last()).toHaveAccessibleName('Me')
    async function snapshot() {
      return await host.evaluate(async room=>{
        const seat=JSON.parse(localStorage.getItem('touch-seat-'+room)!)
        return (await (await fetch('/api/rooms/'+room+'/state',{headers:{Authorization:'Bearer '+seat.token}})).json()).view
      },id) as Screen
    }
    let state=await snapshot()
    const index=state.position.active
    const actor:Page=[host,friend][index]
    const slot=(s:Slot)=>s.kind+'-'+('player' in s?s.player:s.index)
    // The reserve must go first; play those moves, then draw.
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
    await expect(actor.locator('[data-source="drawn-'+index+'"]')).toBeVisible()
    state=await snapshot()
    const drawn=state.position.players[index].drawn!
    const commands:string[]=[]
    actor.on('request',r=>{ if (r.url().endsWith('/command')) commands.push(r.url()) })

    // An impossible placement is refused on the phone, with no request.
    const from:Slot={kind:'drawn',player:index}
    const targets:Slot[]=[...[0,1,2,3,4,5,6,7].map((i):Slot=>({kind:'foundation',index:i})),...[0,1,2,3,4,5,6,7].map((i):Slot=>({kind:'tableau',index:i}))]
    const wrong=targets.find(to=>!canMove(state.position,{from,to} as Move))!
    // The drawn card is already picked up; tapping a pile places it.
    await actor.locator('[data-slot="'+slot(wrong)+'"]').last().click()
    await expect(actor.getByText('That move cannot be made.')).toBeVisible({timeout:300})
    expect(commands).toEqual([])

    // A discard shows the card on the waste before the (slowed) server answers.
    await actor.route('**/command',async route=>{ await new Promise(r=>setTimeout(r,1500)); await route.continue() })
    await actor.getByRole('button',{name:'Discard',exact:true}).click()
    await expect(actor.locator('button[data-slot="waste-'+index+'"]').last()).toHaveAttribute('data-card',String(drawn),{timeout:400})
    expect(commands.length).toBe(1)
    await expect(actor.locator('.active-seat')).toHaveAccessibleName(index===0?'Partner':/^Gil#\d{4}$/,{timeout:5000})
  } finally {await Promise.all(clients.map(c=>c.close()))}
})
