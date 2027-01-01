import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

const folder = join(process.env.LOCALAPPDATA || homedir(), 'NannyLog')
if (!process.env.DEMO) mkdirSync(folder, {recursive:true})
const db = new DatabaseSync(process.env.DEMO ? ':memory:' : join(folder,'hours.sqlite'))
const read = path => readFileSync(new URL(path, import.meta.url))
db.exec(read('../database/ddl/schema.sql').toString())
const entries = () => db.prepare('SELECT * FROM time_entries ORDER BY clock_in DESC').all()
const listeners = new Set()
let revision = crypto.randomUUID()
let undo

function update(body) {
  const now = new Date().toISOString()
  const active = db.prepare('SELECT id FROM time_entries WHERE clock_out IS NULL').get()
  const {action,id,parent,start,end} = body
  let next
  if (action === 'in' && !active && ['Ramon','Rosa'].includes(parent)) {
    const key = crypto.randomUUID()
    db.prepare('INSERT INTO time_entries(id,logged_by,clock_in) VALUES(?,?,?)').run(key,parent,now)
    next = () => db.prepare('DELETE FROM time_entries WHERE id=? AND clock_out IS NULL').run(key)
  } else if (action === 'out' && active && active.id === id) {
    db.prepare('UPDATE time_entries SET clock_out=? WHERE id=?').run(now,id)
    next = () => db.prepare('UPDATE time_entries SET clock_out=NULL WHERE id=?').run(id)
  } else if (action === 'edit' && typeof id === 'string') {
    const valid = t => typeof t === 'string' && t.length === 24 && t <= now &&
      Number.isFinite(Date.parse(t)) && new Date(t).toISOString() === t
    if (!valid(start) || (id === active?.id ? end !== null : !valid(end) || end < start)) return false
    if (!db.prepare('UPDATE time_entries SET clock_in=?, clock_out=? WHERE id=?').run(start,end,id).changes) return false
  } else if (action === 'delete' && typeof id === 'string') {
    const row = db.prepare('DELETE FROM time_entries WHERE id=? RETURNING *').get(id)
    if (!row) return false
    next = () => db.prepare(`INSERT INTO time_entries
      (id,logged_by,clock_in,clock_out,notes,created_at) VALUES (?,?,?,?,?,?)`)
      .run(row.id,row.logged_by,row.clock_in,row.clock_out,row.notes,row.created_at)
  } else if (action === 'undo' && undo && Date.now() <= undo.until) {
    undo.run()
  } else return false
  undo = next && {run:next, until:Date.now()+10000}
  revision = crypto.randomUUID()
  for (const response of listeners) response.write('data: refresh\n\n')
  return true
}

const assets = new Map(Object.entries({
  '/index.html':'text/html','/style.css':'text/css','/app.js':'text/javascript',
  '/hours.js':'text/javascript','/manifest.webmanifest':'application/manifest+json',
  '/icon.svg':'image/svg+xml','/sw.js':'text/javascript'
}))
const serveHost = process.env.TAILSCALE_HOST
if (serveHost && !/^[a-z0-9-]+\.[a-z0-9-]+\.ts\.net$/.test(serveHost))
  throw new Error('TAILSCALE_HOST must be the Serve hostname without https:// or a trailing slash')

createServer(async (req,res) => {
  const path = req.url === '/' ? '/index.html' : req.url
  const fail = code => res.writeHead(code).end()
  res.setHeader('Cache-Control','no-store')
  const {host,origin} = req.headers
  const local = host === '127.0.0.1:'+req.socket.localPort
  if (!local && (!serveHost || host !== serveHost)) return fail(403)
  if (origin !== undefined && origin !== (local ? 'http://' : 'https://')+host) return fail(403)
  try {
    if (req.method === 'GET' && assets.has(path)) {
      const data = read('../public'+path)
      return res.writeHead(200,{'Content-Type':assets.get(path)+'; charset=utf-8'}).end(data)
    }
    if (req.method === 'GET' && path === '/events') {
      res.writeHead(200,{'Content-Type':'text/event-stream'})
      listeners.add(res)
      res.on('close',()=>listeners.delete(res))
      return res.write('data: refresh\n\n')
    }
    if (path !== '/api' || !['GET','POST'].includes(req.method)) return fail(404)
    let status = 200
    if (req.method === 'POST') {
      if (req.headers['content-type'] !== 'application/json') return fail(415)
      let raw = ''
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 2048) return fail(413)
      }
      const body = JSON.parse(raw)
      // No await between checking the revision and completing the single SQL write.
      if (body.revision !== revision) status = 409
      else if (!update(body)) status = 422
    }
    res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify({revision,entries:entries()}))
  } catch { fail(400) }
}).listen(Number(process.env.PORT || 3030),'127.0.0.1',function(){
  console.log('http://127.0.0.1:'+this.address().port)
})
