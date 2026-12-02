import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'

// Run after npm run rooms:build. The test uses a private, in-memory server.
const port = 14283
const server = spawn(process.execPath, ['build/rooms/main.js'], {
  env: {...process.env, PORT:String(port), HOST:'127.0.0.1', TOUCH_DB:':memory:'}
})
const root = 'http://127.0.0.1:'+port+'/api/rooms/'+randomBytes(16).toString('hex')+'/'
const host=randomBytes(32).toString('hex'), guest=randomBytes(32).toString('hex')
function api(token,op,body) {
  return fetch(root+op,{method:op.startsWith('state')?'GET':'POST',
    headers:{Authorization:'Bearer '+token},body:body && JSON.stringify(body),signal:AbortSignal.timeout(20_000)})
}
try {
  for(let i=0;i<50;i++) {
    if(await api(host,'create').then(r=>r.ok).catch(()=>false)) break
    await delay(50)
  }
  const waiting=api(host,'state?since=0&wait=1')
  await delay(150)
  const joined=await (await api(guest,'join')).json()
  const awakened=await (await waiting).json()
  assert.equal(awakened.revision,joined.revision)
  assert.equal(awakened.self,0)
  assert.ok(awakened.view)
  assert.equal((await api('f'.repeat(64),'state?since=1&wait=1')).status,403)
  const start=Date.now()
  const heartbeat=await (await api(host,'state?since=1&wait=1')).json()
  assert.equal(heartbeat.revision,1)
  assert.equal(heartbeat.view,undefined)
  assert.ok(Date.now()-start>=14_000)
  console.log('Join notification, seat authorization and idle heartbeat passed.')
} finally {server.kill()}
