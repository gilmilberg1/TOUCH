import {test,expect} from '@playwright/test'
// The owner's pre-launch reset, on the admin server (4187): every player leaves the server, after typing RESET.
const SITE='http://127.0.0.1:4187', KEY='e2e-admin-key'
const admin={Authorization:'Bearer '+KEY}
test('the owner resets all players: refused without RESET, then the player list is empty',async({request})=>{
  const token='ab'.repeat(32)
  await request.post(SITE+'/api/hello',{headers:{Authorization:'Bearer '+token},data:{lang:'en',platform:'web',version:'e2e'}})
  await expect.poll(async()=>(await (await request.get(SITE+'/api/admin/players',{headers:admin})).json()).recent.length).toBeGreaterThan(0)
  const refused=await request.post(SITE+'/api/admin/players/reset-all',{headers:admin,data:{confirm:'reset'}})
  expect(refused.status()).toBe(400)
  const done=await request.post(SITE+'/api/admin/players/reset-all',{headers:admin,data:{confirm:'RESET'}})
  expect(await done.json()).toEqual({ok:true})
  const after=await (await request.get(SITE+'/api/admin/players',{headers:admin})).json()
  expect(after.recent).toEqual([])
  expect(after.top).toEqual([])
  const stranger=await request.post(SITE+'/api/admin/players/reset-all',{data:{confirm:'RESET'}})
  expect(stranger.status()).toBe(403)
})
