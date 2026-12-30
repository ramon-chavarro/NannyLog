import test from 'node:test'
import assert from 'node:assert/strict'
import {monday,duration,csv,totals} from '../public/hours.js'
test('today combines overnight, completed and active shifts from local midnight',()=>{
  const hour = 3600000
  const at = h => new Date(2026,11,29,h).toISOString()
  const rows = [
    {clock_in:at(-2),clock_out:at(1)},
    {clock_in:at(2),clock_out:at(4)},
    {clock_in:at(5),clock_out:null}
  ]
  assert.deepEqual(totals(rows,Date.parse(at(6))),{today:4*hour,week:6*hour})
  assert.deepEqual(totals(rows,Date.parse(at(24))),{today:0,week:24*hour})
})
test('weekly total clips Sunday while CSV keeps the full shift',()=>{
  const now = +new Date(2026,11,28,1)
  const row = {logged_by:'Rosa',clock_in:new Date(now-7200000).toISOString(),clock_out:null}
  assert.equal(duration(row,now,monday(now)),3600000)
  assert.ok(csv([row],now).endsWith('Rosa,'+row.clock_in+',,02:00:00'))
  row.clock_out = new Date(now-1800000).toISOString()
  assert.equal(duration(row,now,monday(now)),1800000)
  assert.ok(csv([row],now).endsWith(row.clock_out+',01:30:00'))
})
