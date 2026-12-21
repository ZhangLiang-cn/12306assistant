// Calendar math in Chinese railway local dates. An estimated departure never
// grants permission to buy a seat: only fresh website results can do that.
const chinaDay=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'})
const shiftDay=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)
const pad2=n=>String(n).padStart(2,'0')
const atChina=(date,time)=>Date.parse(date+'T'+time+':00+08:00')
let lastOfficial='',calendarStart='',windowDays=15,clockCache
function expandCalendar(dates){
 calendarStart=dates[0]
 lastOfficial=dates.at(-1)
 windowDays=Math.round((Date.parse(lastOfficial)-Date.parse(calendarStart))/86400000)+1
 if(windowDays<7||windowDays>60)windowDays=15
 return Array.from({length:Math.max(60,dates.length)},(_,i)=>{
  const day=shiftDay(calendarStart,i)
  return [day,day+(day>lastOfficial?' · 预览':'')]
 })
}
async function saleClocks(){
 if(clockCache?.day===chinaDay())return clockCache.times
 const times=new Map()
 try{
  const res=await fetch('https://kyfw.12306.cn/index/otn/index12306/queryAllCacheSaleTime',{credentials:'omit',signal:AbortSignal.timeout(5500)})
  if(!res.ok)return times
  for(const item of (await res.json()).data){
   const hm=String(item.sale_time||'').padStart(4,'0')
   if(!item.sale_time||!/^([01]\d|2[0-3])[0-5]\d$/.test(hm))continue
   const value=hm.slice(0,2)+':'+hm.slice(2)
   times.set(item.station_name,value)
   if(item.station_telecode)times.set(item.station_telecode,value)
  }
  if(times.size)clockCache={day:chinaDay(),times}
 }catch{}
 return times
}
function officialSale(row,ride){
 const stamp=String(row.stamp||'').match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})/)
 if(stamp){
  const date=stamp.slice(1,4).join('-'),time=stamp.slice(4).join(':')
  if(date<=ride&&atChina(date,time)>0)return {date,time}
 }
 const note=row.sale||row.note||''
 const match=note.match(/(?:(\d+)月(\d+)日)?(\d{1,2})[点:](\d{1,2})?分?(?:起售|开售)/)
 if(!match)return null
 let date=chinaDay()
 if(match[1]){
  const md=pad2(match[1])+'-'+pad2(match[2])
  date=(Number(ride.slice(0,4))-(md>ride.slice(5)?1:0))+'-'+md
 }
 return {date,time:pad2(match[3])+':'+pad2(match[4]||0)}
}
function statusOf(row){
 if(row.sale)return row.sale
 if(row.note&&!/^(预[订定]|购买|候补|--)$/.test(row.note))return row.note
 if(row.seats.some(s=>s.qty>0&&s.name!=='无座'))return '有票'
 if(row.seats.some(s=>s.qty>0))return '仅无座'
 if(row.seats.some(s=>s.hb||s.left==='候补'))return '可候补'
 if(row.seats.some(s=>s.left==='待售'))return '待售 · 时间待定'
 if(row.seats.length&&row.seats.every(s=>s.left==='无'||s.left==='0'))return '无票'
 return '暂无余票信息'
}
function formatSale(info,estimated){
 const [,m,d]=info.date.split('-')
 return (estimated?'预计 ':'')+Number(m)+'月'+Number(d)+'日 '+info.time+' 起售'
}
function realRows(list,ride){
 return list.map(row=>{
  const info=officialSale(row,ride)
  if(!info)return row
  return {...row,sale:formatSale(info,false),saleAt:atChina(info.date,info.time)}
 })
}
function previewRow(row,ride,reference,clocks){
 const hasDatedSale=/^\d{12}/.test(row.stamp||'')||/\d+月\d+日/.test(row.note||'')
 const direct=reference||!hasDatedSale?null:officialSale(row,ride)
 const time=clocks.get(row.fromCode)||clocks.get(row.from)
 const info=direct||(time?{date:shiftDay(ride,1-windowDays),time}:null)
 const saleAt=info?atChina(info.date,info.time):0
 const sale=saleAt>Date.now()?formatSale(info,!direct):'待公布 · 暂不可售'
 return {...row,preview:true,reference,saleAt,sale,note:'',stamp:'',seats:row.seats.map(s=>({name:s.name,left:'待售',price:'',qty:0,hb:false}))}
}
async function lookupTrip(trip){
 if(trip.date<=lastOfficial)return {route:trip,raw:realRows(await call('query',trip),trip.date)}
 say('查询 '+trip.date+' 的车次和起售时间…')
 const clocks=saleClocks()
 let list=await call('schedule',trip).catch(()=>[])
 let reference=''
 if(!Array.isArray(list)||!list.length){
  // If the requested timetable is unpublished, label the comparison day explicitly.
  reference=trip.date
  while(reference>lastOfficial)reference=shiftDay(reference,-7)
  say('该日时刻表未取得，正在查询同星期参考班次…')
  list=await call('query',{...trip,date:reference})
 }
 const times=await clocks
 return {route:trip,preview:true,reference,raw:list.map(r=>previewRow(r,trip.date,reference,times))}
}

function filterByCriteria(list,time,[types,units,classes]){
 const matches=(arr,fn)=>!arr.length||arr.some(fn)
 return list.filter(r=>{
  const hm=r.time.replace(':','')
  return hm>=time.slice(0,4)&&hm<time.slice(4)&&matches(types,v=>r.train.startsWith(v.at(-2)))&&matches(units,v=>r.tags.some(t=>t.includes(v)))&&matches(classes,v=>r.seats.some(s=>s.name===v))
 })
}
