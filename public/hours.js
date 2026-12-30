export function totals(rows, now) {
  const midnight = new Date(now).setHours(0,0,0,0)
  const start = monday(now)
  let today = 0, week = 0
  for (const row of rows) {
    today += duration(row, now, midnight)
    week += duration(row, now, start)
  }
  return {today, week}
}
export function duration(row, now, from = -Infinity) {
  return Math.max(0,(row.clock_out ? Date.parse(row.clock_out) : now) - Math.max(from,Date.parse(row.clock_in)))
}
export function monday(now) {
  const day = new Date(now)
  day.setHours(0,0,0,0)
  day.setDate(day.getDate() - (day.getDay()+6)%7)
  return +day
}
export function elapsed(ms) {
  return [Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60]
    .map(x=>String(x).padStart(2,'0')).join(':')
}
export function csv(rows,now) {
  return ['Logged by,Start UTC,End UTC,Duration (HH:MM:SS)',...rows.map(r=>
    [r.logged_by,r.clock_in,r.clock_out,elapsed(duration(r,now))].join(','))].join('\r\n')
}
