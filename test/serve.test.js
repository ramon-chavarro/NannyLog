import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {request} from 'node:http'

const host = 'machine.example.ts.net'
for (const enabled of [false,true]) {
  test('Serve hostname enabled: '+enabled, {timeout:10000}, async t => {
    const server = spawn(process.execPath,['server/server.js'],{
      env:{...process.env,DEMO:'1',PORT:'0',TAILSCALE_HOST:enabled ? host : ''}
    })
    t.after(()=>server.kill())
    const url = new URL((await server.stdout.iterator().next()).value.toString().trim())
    function api(Host,Origin,body) {
      return new Promise((resolve,reject)=>{
        const headers = {Host,'Content-Type':'application/json'}
        if (Origin) headers.Origin = Origin
        const req = request(new URL('/api',url),{headers,method:body?'POST':'GET'},res=>{
          let raw = ''
          res.on('data',chunk=>raw+=chunk)
          res.on('end',()=>resolve({status:res.statusCode,raw}))
        })
        req.on('error',reject)
        req.end(JSON.stringify(body))
      })
    }
    assert.equal((await api(url.host,url.origin)).status,200)
    assert.equal((await api('other.example.ts.net')).status,403)
    assert.equal((await api(host,'http://'+host,{})).status,403)
    assert.equal((await api(host,'https://other.example.ts.net',{})).status,403)
    const initial = await api(host)
    assert.equal(initial.status,enabled ? 200 : 403)
    if (!enabled) return
    const {revision} = JSON.parse(initial.raw)
    const result = await api(host,'https://'+host,{revision,action:'in',parent:'Rosa'})
    assert.equal(result.status,200)
    assert.equal(JSON.parse(result.raw).entries[0].logged_by,'Rosa')
  })
}
