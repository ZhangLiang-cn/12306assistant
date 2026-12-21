// Pure timetable processing. No network operations or passenger data.
importScripts('schedule.js')
self.onmessage=({data:{chunk,date,time,filters}})=>{
 const all=realRows(chunk,date)
 const matches=new Set(filterByCriteria(all,time,filters))
 self.postMessage({all,keep:all.map(row=>matches.has(row))})
}
