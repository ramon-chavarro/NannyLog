import {duration,elapsed,monday,totals,csv} from './hours.js'
const $ = selector => document.querySelector(selector)
const clock = $('#clock'), toast = $('#toast'), status = $('#status')
let parent = localStorage.getItem('parent')
let state, active, saving = false, connected = false, sequence = 0, timeout
const date = t => new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'})
const time = t => new Date(t).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})
function controls() {
  $('#settings').textContent = parent ? parent+' ⚙' : 'Settings'
  clock.disabled = !parent || saving || !connected
  $('#download').disabled = !connected || saving || !state?.entries.length
  document.querySelectorAll('form button, #toast button, .edit').forEach(b=>b.disabled=saving || !connected)
}
$('#who').hidden = !!parent
$('#settings').onclick = ()=>$('#who').hidden = !$('#who').hidden
for (const b of document.querySelectorAll('#who button')) b.onclick = ()=>{
  parent = b.textContent
  localStorage.setItem('parent',parent)
  $('#who').hidden = true
  controls()
}

function tick() {
  if (!state) return
  const now = Date.now(), from = monday(now)
  $('#dates').textContent = date(from)+' – today'
  const {today, week} = totals(state.entries, now)
  $('#today').textContent = elapsed(today)
  $('#todayDate').textContent = date(now)
  $('#total').textContent = elapsed(week)
  if (active) $('#timer').textContent = elapsed(duration(active,now))
}
setInterval(tick,1000)

function edit(row,card) {
  $('form')?.remove()
  const form = document.createElement('form')
  const inputs = [row.clock_in,row.clock_out].filter(Boolean).map((t,i)=>{
    const label = document.createElement('label')
    label.textContent = i ? 'End' : 'Start'
    const input = document.createElement('input')
    input.type = 'datetime-local'
    input.required = true
    input.step = 'any'
    input.value = new Date(Date.parse(t)-new Date(t).getTimezoneOffset()*60000).toISOString().slice(0,-1)
    label.append(input)
    form.append(label)
    const original = input.value
    return ()=>input.value === original ? t : new Date(input.value).toISOString()
  })
  form.insertAdjacentHTML('beforeend','<button>Save</button> <button type="button">Cancel</button>')
  form.lastChild.onclick = ()=>form.remove()
  form.onsubmit = e=>{
    e.preventDefault()
    write({action:'edit',id:row.id,start:inputs[0](),end:inputs[1]?.() ?? null})
  }
  card.after(form)
}
function render() {
  $('form')?.remove()
  active = state.entries.find(r=>!r.clock_out)
  clock.textContent = active ? 'Clock Out' : 'Clock In'
  clock.classList.toggle('active',!!active)
  status.textContent = 'No active shift'
  if (active) {
    status.textContent = 'Clocked in at '+time(active.clock_in)+' by '+active.logged_by
    status.insertAdjacentHTML('beforeend','<div id="timer"></div><button class="edit">Edit start time</button>')
    $('#status button').onclick = ()=>edit(active,status)
  }
  const history = $('#history')
  history.replaceChildren()
  for (const row of state.entries.filter(r=>r.clock_out).slice(0,10)) {
    const card = document.createElement('article')
    card.innerHTML = '<div><b></b><small></small></div><button class="edit">Edit time</button>'
    card.querySelector('b').textContent = date(row.clock_in)+' · '+elapsed(duration(row))
    const endDate = date(row.clock_in) === date(row.clock_out) ? '' : date(row.clock_out)+' '
    card.querySelector('small').textContent = time(row.clock_in)+' – '+endDate+time(row.clock_out)+' · '+row.logged_by
    card.querySelector('button').onclick = ()=>edit(row,card)
    history.append(card)
  }
  if (!history.children.length) history.textContent = 'Completed shifts will appear here.'
  tick()
}

function accept(data) {
  connected = true
  if (state?.revision !== data.revision) {
    if ($('form') && !saving) $('#notice').textContent = 'Shifts changed. Please review before editing again.'
    state = data
    render()
  }
  controls()
}
function offline() {
  connected = false
  $('#notice').textContent = 'Connection lost. Reconnecting…'
  controls()
}
async function refresh() {
  if (saving) return
  const request = ++sequence
  try {
    const data = await (await fetch('/api')).json()
    if (request === sequence) {
      if (!connected) $('#notice').textContent = ''
      accept(data)
    }
  } catch { if (request === sequence) offline() }
}
async function write(change,revision=state.revision) {
  if (saving || !connected) return
  saving = true
  sequence++
  controls()
  toast.hidden = true
  $('#notice').textContent = ''
  try {
    const res = await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...change,revision})})
    const data = await res.json()
    accept(data)
    if (!res.ok) $('#notice').textContent = res.status === 409 ?
      'Another change came first. Showing the latest shifts.' :
      'Change unavailable. Check the times or Undo deadline.'
    else if (['in','out'].includes(change.action)) {
      $('#toast span').textContent = 'Clocked '+change.action
      $('#toast button').onclick = ()=>write({action:'undo'},data.revision)
      toast.hidden = false
      clearTimeout(timeout)
      timeout = setTimeout(()=>toast.hidden=true,9000)
    }
  } catch { offline() }
  finally { saving = false; controls(); refresh() }
}
clock.onclick = ()=>write(active ? {action:'out',id:active.id} : {action:'in',parent})
$('#download').onclick = ()=>{
  const a = document.createElement('a')
  a.download = 'NannyLog.csv'
  a.href = URL.createObjectURL(new Blob([csv(state.entries,Date.now())],{type:'text/csv'}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
controls()
refresh()
const events = new EventSource('/events')
events.onmessage = refresh
events.onerror = offline
window.addEventListener('focus',refresh)
document.addEventListener('visibilitychange',()=>{if (!document.hidden) refresh()})
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js')
