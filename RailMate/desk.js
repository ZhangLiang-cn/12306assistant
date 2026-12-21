const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const say=s=>$('#status').textContent=s
const pause=n=>new Promise(r=>setTimeout(r,n))
const url='https://kyfw.12306.cn/otn/leftTicket/init'
let tab,stations=[],rows=[],people=[],route,selected=new Set(),seats=new Set(),names=new Set(),loading=false,running=false,generation=0,online=false
function el(tag,label,cls){
 const a=document.createElement(tag);a.textContent=label||'';if(cls)a.className=cls;return a
}
async function exec(id,op,d){
 const [{result}]=await chrome.scripting.executeScript({target:{tabId:id},func:railway,args:[op,d||{}]})
 if(result?.error)throw Error(result.error)
 if(result===undefined)throw Error('官网页面变化，请重新同步。')
 return result
}
const call=(op,d)=>exec(tab,op,d)
async function focusSite(){
 try{const t=await chrome.tabs.update(tab,{active:true});await chrome.windows.update(t.windowId,{focused:true})}
 catch{say('官网标签页已关闭，请重新同步。')}
}
$('#site').onclick=async()=>{
 const open=await railwayTabs()
 const target=open.find(x=>x.id===tab)||open[0]
 if(!target){await chrome.tabs.create({url});return}
 await chrome.windows.update(target.windowId,{focused:true});await chrome.tabs.update(target.id,{active:true})
}
async function ready(id){
 for(let i=0;i<60;i++){
  const t=await chrome.tabs.get(id)
  if(t.status==='complete'&&t.url?.startsWith('https://'))return t
  await pause(300)
 }
 throw Error('官网加载超时，请重新同步。')
}
// Move the three layers on the browser frame clock, independently of CSS
// animation preferences, the query loop and the countdown progress bar.
const flowToggle=$('#flowEnabled'),monitor=$('.monitor')
const stripes=$('#stripes'),sweep=$('#sweep'),beam=$('#beam')
let frameId=null
try{flowToggle.checked=localStorage.getItem('railFlow')!=='off'}catch{}
function paintFlow(t){
 stripes.style.transform='translate3d('+(t%480/480*120)+'px,0,0)'
 sweep.style.transform='translate3d('+(-100+t%1150/1150*340)+'%,0,0)'
 beam.style.transform='translate3d('+(t%420/420*320)+'px,0,0)'
 frameId=requestAnimationFrame(paintFlow)
}
function syncFlow(){
 const active=running&&flowToggle.checked&&!document.hidden
 monitor.classList.toggle('motionOn',active)
 if(!active){
  if(frameId!==null)cancelAnimationFrame(frameId)
  frameId=null
 }else if(frameId===null&&typeof requestAnimationFrame==='function'){
  frameId=requestAnimationFrame(paintFlow)
 }
}
flowToggle.onchange=()=>{
 try{localStorage.setItem('railFlow',flowToggle.checked?'on':'off')}catch{}
 syncFlow()
}
document.addEventListener('visibilitychange',syncFlow)
function state(){
 if(!running)$('#pulse').textContent=loading?'读取中':'待命'
 document.body.classList.toggle('busy',running||loading)
 monitor.classList.toggle('racing',running)
 syncFlow()
 $('#interval').disabled=$('#power').disabled=running
 if(!running&&!loading)resetBar()
 $('#count').textContent=rows.length+' 趟 · 已选 '+selected.size;queueText()

 for(const x of all('#filters input,#filters button,#legs button,#hb,.route input,.route select,.toolbar input,#sync,#swap,#query,#rows input,#people input,#seats input,#auto'))x.disabled=running||loading||x.dataset.lock==='1'
 $('#query').disabled=running||loading||!stations.length
 $('#start').disabled=loading||!online||!names.size||!seats.size||!selected.size
 $('#start').hidden=running;$('#stop').hidden=!running
 $('#start').textContent=$('#auto').checked?'开始监控并自动下单':'开始监控并选票'
}
function clear(){
 fitStations()
 pageNo=1;$('nav').hidden=true;$('#metric').textContent='';generation++;selected.clear();names.clear();seats.clear();rows=[];people=[];route=null
 $('#auto').checked=false;$('#count').textContent='';$('#rows').replaceChildren(head(),el('div','请选择车站和日期后查询','empty'));$('#legs').hidden=true;legs=[];raw=[];$('#returnField').hidden=!$('#round').checked;$('#hb').checked=false
 $('#people').textContent='勾选车次后读取常用乘车人';$('#seats').textContent='按所选车次展示';state()
}
async function sync(){
 if(loading||running)return
 loading=true;online=false;clear();say('正在连接官网…');$('#login').textContent='同步中…'
 try{
  const tabs=await railwayTabs()
  tab=findQuery(tabs)?.id
  if(!await requireLogin())return
  const data=await loadChoices()
  if(!data.stations.length||!data.dates.length||!data.times.length)throw Error('未读取到站名或日期，请刷新官网。')
  stations=data.stations
  const calendar=expandCalendar(data.dates)
  for(const [id,list] of [['#back',calendar],['#date',calendar],['#time',data.times]]){
   const old=$(id).value;$(id).replaceChildren(...list.map(([v,l])=>new Option(l,v)))
   if(list.some(x=>x[0]===old))$(id).value=old
  }

  say('已连接官网，输入中文或拼音选择车站。')
 }catch(e){if(!online)uncertain();else say(e.message)}
 finally{loading=false;state()}
}
$('#sync').onclick=sync
for(const input of all('.route input')){
 const box=input.nextElementSibling
 let active=-1
 box.id=input.id+'-list';box.setAttribute('role','listbox')
 input.setAttribute('role','combobox');input.setAttribute('aria-controls',box.id);input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-label',input.id==='from'?'出发站':'到达站')
 function closeList(){active=-1;box.replaceChildren();input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant')}
 closeList()
 function suggest(){
  const q=input.value.trim().toLowerCase()
  closeList()
  if(!q)return
  const matches=stations.filter(a=>[a[0],a[2],a[3]].some(x=>x?.startsWith(q))).sort((a,b)=>a[0].length-b[0].length)
  for(const [name] of matches.slice(0,9)){
   const b=el('button',name);b.tabIndex=-1;b.id=box.id+'-'+box.children.length;b.setAttribute('role','option');input.setAttribute('aria-expanded','true')
   b.onmousedown=e=>e.preventDefault()
   b.onclick=()=>{input.value=name;closeList();clear()}
   box.append(b)
  }
 }
 input.oninput=()=>{clear();suggest()};input.onfocus=suggest
 input.onblur=closeList
 input.onkeydown=e=>{
  if(e.isComposing)return
  if(e.key==='Escape')return closeList()
  if(!box.children.length)return
  if(e.key==='Enter'){e.preventDefault();box.children[Math.max(active,0)].click();return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault()
  const n=box.children.length
  active=(active<0?(e.key==='ArrowDown'?0:n-1):(active+(e.key==='ArrowDown'?1:-1)+n)%n)
  Array.from(box.children).forEach((b,i)=>b.setAttribute('aria-selected',String(i===active)))
  input.setAttribute('aria-activedescendant',box.children[active].id)
  box.children[active].scrollIntoView({block:'nearest'})
 }
}
$('#swap').onclick=()=>{const a=$('#from'),b=$('#to');[a.value,b.value]=[b.value,a.value];clear()}
for(const x of all('.route select,.toolbar input'))x.onchange=clear
$('#auto').onchange=state
function choice(parent,label,set,key,change,locked=false){
 const wrap=el('label'),input=el('input');input.type='checkbox';input.checked=set.has(key)
 if(locked)input.dataset.lock='1'
 input.onchange=()=>{if(input.checked)set.add(key);else set.delete(key);$('#auto').checked=false;change();state()}
 wrap.append(input,label);parent.append(wrap);return wrap
}
let pageNo=1
function turn(n){pageNo=n;renderRows();state()}
$('#size').onchange=()=>turn(1)
$('#prev').onclick=()=>turn(pageNo-1)
$('#next').onclick=()=>turn(pageNo+1)
function emptyMessage(){
 if(!route)return '请选择车站和日期后查询'
 const trip=route.from[0]+' → '+route.to[0]+'　'+route.date
 if(legs[leg]?.preview&&!raw.length)return trip+'　暂未取得当日车次，参考日期也没有匹配班次。请稍后查询。'
 return raw.length?trip+'　共 '+raw.length+' 趟车，当前筛选无匹配。请放宽筛选条件。':trip+'　未找到直达列车。可更换日期、车站或在官网查询中转换乘。'
}
function renderRows(){
 const size=Number($('#size').value),total=Math.ceil(rows.length/size)
 pageNo=Math.max(1,Math.min(total,pageNo))
 $('nav').hidden=total<2
 $('#prev').disabled=pageNo<=1;$('#next').disabled=pageNo>=total
 const pages=$('#pages');pages.replaceChildren()
 for(let i=1;i<=total;i++){
  if(i!==1&&i!==total&&Math.abs(i-pageNo)>1){
   if(i===2||i===total-1)pages.append(' … ')
   continue
  }
  const b=el('button',i,i===pageNo?'current':'');b.onclick=()=>turn(i);pages.append(b)
 }

 $('#count').textContent=rows.length+' 趟'
 const box=$('#rows');box.replaceChildren(head())
 if(!rows.length)box.append(el('div',emptyMessage(),'empty'))
 for(const r of rows.slice((pageNo-1)*size,pageNo*size)){
  const line=el('span','','grid')
  const wrap=choice(box,'',selected,r.key,options);wrap.className='row'
  const train=el('b',r.train);train.prepend(wrap.firstChild);train.append(el('small',r.tags.join(' · ')))
  const dep=el('span');dep.append(el('time',r.time),el('small',r.from))
  const arr=el('span',r.arrive);arr.append(el('small',r.to))
  const dur=el('span',r.duration);dur.append(el('small',r.day))
  const status=el('span',statusOf(r),r.sale?'warn saleStatus':'saleStatus')
  if(r.preview)status.title='乘车日期 '+route.date+' · '+r.from+'站 · '+(r.reference?'参考 '+r.reference+' 班次':'目标日时刻表')
  if(r.preview)status.append(el('small',r.reference?'参考 '+r.reference:'预售期外'))
  line.append(train,dep,arr,dur,status)
  wrap.append(line)
  for(const s of r.seats)wrap.append(el('span',s.name+' '+(/^\d+$/.test(s.left)?s.left+'张':s.left)+(s.price?' · ¥'+s.price:''),'ticket '+(s.qty?'yes':s.hb?'warn':'')))
  if(!r.seats.length)wrap.append('官网暂未提供席别信息')
 }
}
async function options(){
 const available=new Set(rows.filter(r=>selected.has(r.key)).flatMap(x=>x.seats.map(y=>y.name)))
 if(rows.some(r=>selected.has(r.key)&&!r.seats.length))for(const n of seatList)available.add(n)
 for(const s of seats)if(!available.has(s))seats.delete(s)
 $('#seats').replaceChildren()
 for(const s of available)choice($('#seats'),s,seats,s,()=>{})
 if(!selected.size){names.clear();people=[];$('#people').textContent='请先勾选车次';$('#seats').textContent='按所选车次展示';return}
 if(people.length)return
 loading=true;state()
 try{
  if(!await requireLogin())return
  await ensureTab()
  people=await call('people');online=true;$('#login').textContent='●  12306 已登录'
  $('#people').replaceChildren()
  for(const p of people){
   const locked=(route.student?!p.student:!p.adult)||people.filter(x=>x.name===p.name).length!==1
   choice($('#people'),p.name+(locked?'（同名或票种不符）':''),names,p.name,()=>{if(names.size>5){names.delete(p.name);say('最多选择 5 人');for(const x of all('#people input'))x.checked=names.has(x.parentElement.textContent)}},locked)
  }
 }catch(e){say(e.message)}
 finally{loading=false;state()}
}
$('#query').onclick=async()=>{
 clear()
 const station=id=>stations.find(x=>x[0]===$(id).value.trim())
 const from=station('#from'),to=station('#to')
 if(!from||!to||from===to)return say('请从建议中选择两个不同车站。')
 route={from,to,student:$('#student').checked,date:$('#date').value,time:$('#time').value}
 if($('#round').checked&&$('#back').value<route.date)return say('返程日期不能早于出发日期。')
 loading=true;state();say('正在查询官网余票…')
 try{
  if(!await requireLogin())return
  await ensureTab()
  legs=[await lookupTrip(route)]
  if($('#round').checked){
   const reverse={...route,from:to,to:from,date:$('#back').value}
   legs.push(await lookupTrip(reverse))
  }
  chooseLeg(0)
 }
 catch(e){say(e.message)}
 finally{loading=false;state()}
}
$('#stop').onclick=()=>{generation++;activeProcessor?.close();running=false;$('#auto').checked=false;state();say('已停止。已发出的请求无法撤回，请核对官网订单。')}
$('#start').onclick=async()=>{
 if(running||!selected.size||!names.size||!seats.size)return
 if(!validInterval())return
 const queued=raw.filter(x=>selected.has(x.key))
 if(queued.some(x=>x.preview&&!(saleTime(x)>Date.now())))return say('该日期起售时间无法确认，请刷新查询后再开始。')
 const delay=period()
 const processor=createProcessor(workerLimit());activeProcessor=processor
 const token=++generation,auto=$('#auto').checked
 const guard=()=>{if(token!==generation)throw Error('已停止')}
 const request=async(op,d)=>{guard();const x=await call(op,d);guard();return x}
 running=true;state();$('#pulse').textContent='等待 '+delay+' 秒';$('#metric').textContent=''
 try{
  say('正在启用声音提醒…');await enableSound();guard();await ensureTab();guard()
  if(!await requireLogin())return
  guard();await waitForSale(token);guard()
  if(legs[leg].preview){
   say('正在重新核对目标乘车日的官网班次…')
   await ensureTab();guard()
   await chrome.tabs.reload(tab);await pause(600);await ready(tab);guard()
   const fresh=await request('init')
   if(!fresh.dates.includes(route.date))throw Error('官网尚未开放目标日期，请稍后重新查询。')
   lastOfficial=fresh.dates.at(-1)
   legs[leg].preview=false;legs[leg].reference=''
  }
 let lastLogin=performance.now(),previousStart=null
 for(let n=1;;n++){
   resetBar()
   $('#pulse').textContent='设置 '+delay+' 秒'
   if(performance.now()-lastLogin>60000){
    say('正在核对登录状态…')
    if(!await requireLogin())throw Error('请检查购票会话。')
    guard();lastLogin=performance.now()
   }
   const began=performance.now()
   const sample=previousStart===null?'首轮采样中':'实测间隔 '+formatElapsed(began-previousStart)
   previousStart=began
   $('#metric').textContent=sample
   say('第 '+n+' 次查询 · '+[...selected].join('、')+' · '+[...seats].join(' → '))
   const list=await request('query',{...route,power:$('#power').value})
   const processed=await processor.process(list,route)
   guard()
   raw=processed[0];rows=processed[1]
   legs[leg].raw=raw;renderRows();state()
   if(n===1&&queued.some(x=>x.preview)&&!rows.some(x=>selected.has(x.key)))throw Error('目标日期的车次、时刻或实际车站与预览不符，请重新选择。')
   for(const r of rows.filter(x=>selected.has(x.key))){
    const seat=[...seats].find(s=>r.seats.some(x=>x.name===s&&x.qty>=names.size))
    if(!seat)continue
    const d={...route,actualFrom:r.from,actualTo:r.to,key:r.key,train:r.train,depart:r.time,seat,names:[...names]}
    say(r.train+' '+seat+' 余票充足，正在进入官网…')
    if(performance.now()-lastLogin>5000&&!await requireLogin())throw Error('请检查购票会话。')
    await request('book',d)
    watchPayment(tab)
    tone(false)
    await focusSite()
    for(const op of auto?['fill','submit','confirm']:['fill']){
     let done=false
     for(let i=0;i<50;i++){
      await pause(600);guard()
      const page=await chrome.tabs.get(tab)
      if(page.url?.includes('/otn/payOrder/')){paid(tab);return}
      if(page.status!=='complete'||!page.url?.includes('/otn/confirmPassenger/'))continue
      const result=await request(op,d)
      if(result===({fill:'ready',submit:'submitted',confirm:'confirmed'})[op]){done=true;break}
     }
     if(!done)throw Error('官网未进入下一步，请人工检查，勿重复提交。')
    }
    say(auto?'已请求确认，等待官网排队并转到支付页，请勿重复提交。':'已选好乘车人和席别，请在官网手动提交。')
    return
   }
   if($('#hb').checked){
    for(const r of rows.filter(x=>selected.has(x.key)&&!x.sale)){
     const seat=[...seats].find(s=>r.seats.some(x=>x.name===s&&x.hb))
     if(!seat)continue
     const d={...route,actualFrom:r.from,actualTo:r.to,key:r.key,train:r.train,seat,names:[...names],send:auto}
     say('正在转入候补 · '+r.key+' '+seat)
     await request('hb',d);tone(false);watchPayment(tab);await focusSite()
     for(let i=0;i<45;i++){
      await pause(650);guard()
      const t=await chrome.tabs.get(tab)
      if(t.status!=='complete'||!t.url?.includes('/view/lineUp_toPay.html'))continue
      const result=await request('hbfill',d)
      if(result==='ready'||result==='sent'){say(result==='sent'?'已点击提交候补，请核对官网结果并支付。':'已选候补乘车人，请核对兑现截止时间并提交。');return}
     }
     throw Error('请检查候补页面是否需要身份核验。')
    }
   }
   const spent=performance.now()-began
   $('#metric').textContent=sample+' · 本轮耗时 '+formatElapsed(spent)
   const wait=Math.min(delay,nextSale()||delay)
   say((rows.length?'余票不足，':emptyMessage()+' ')+wait+' 秒后再次查询 · 已选 '+selected.size+' 趟')
   const allWaiting=raw.filter(x=>selected.has(x.key))
   if(allWaiting.length===selected.size&&allWaiting.every(x=>saleTime(x)>Date.now()))await waitForSale(token)
   else await countdown(wait,token)
   guard()
  }
 }catch(e){if(token===generation)say('已暂停 · '+e.message)}
 finally{processor.close();if(activeProcessor===processor)activeProcessor=null;if(token===generation){running=false;$('#auto').checked=false;state()}}
}
const interval=$('#interval')
const period=()=>interval.valueAsNumber
function validInterval(){
 const ok=interval.valueAsNumber>=0.0001&&interval.valueAsNumber<=86400
 $('#effective').textContent=ok?'每轮结束后等待 '+period()+' 秒 · 实测间隔包含官网响应和浏览器调度时间':'请输入 0.0001 至 86400 秒'
 return ok
}
interval.max=86400
interval.oninput=validInterval
function workerLimit(){
 const max=({ultra:2,max:4})[$('#power').value]||0
 return Math.min(max,Math.max(1,(navigator.hardwareConcurrency||2)-1))
}
function describePower(){
 const n=workerLimit()
 $('#threads').textContent=n?'本地车次处理 · 最多 '+n+' 个工作线程，按车次数量分配':''
}
$('#power').onchange=()=>{
 if(!workerLimit())interval.value=$('#power').value
 describePower();validInterval()
}
describePower();validInterval()

// Reuse each worker across rounds and keep the original train order.
function createProcessor(limit){
 const pool=[]
 let disabled=!limit||typeof Worker==='undefined'
 function close(){
  disabled=true
  for(const entry of pool){entry.cancel?.();entry.worker.terminate()}
  pool.length=0
 }
 async function process(list,trip){
  const filters=criteria()
  const count=Math.min(limit,list.length)
  if(!disabled&&count){
   try{
    while(pool.length<count)pool.push({worker:new Worker('compute.js')})
    const parts=await Promise.all(pool.slice(0,count).map((entry,i)=>new Promise((resolve,reject)=>{
     const worker=entry.worker
     const fail=()=>{clearTimeout(timeout);reject(Error('worker unavailable'))}
     const timeout=setTimeout(fail,3000)
     entry.cancel=fail
     worker.onerror=worker.onmessageerror=fail
     worker.onmessage=({data})=>{clearTimeout(timeout);entry.cancel=null;resolve(data)}
     const chunk=list.slice(Math.floor(i*list.length/count),Math.floor((i+1)*list.length/count))
     worker.postMessage({chunk,date:trip.date,time:trip.time,filters})
    })))
    return [parts.flatMap(p=>p.all),parts.flatMap(p=>p.all.filter((_,i)=>p.keep[i]))]
   }catch{close()}
  }
  const normalized=realRows(list,trip.date)
  return [normalized,filterByCriteria(normalized,trip.time,filters)]
 }
 return {process,close}
}
let activeProcessor
function formatElapsed(ms){
 if(ms<0.1)return '<0.1 毫秒'
 return ms<1000?Number(ms.toFixed(1))+' 毫秒':Number((ms/1000).toFixed(3))+' 秒'
}
let motion,timer,finish,wakeup
function resetBar(){
 motion?.cancel();motion=null
 clearInterval(timer);clearTimeout(wakeup)
 finish?.();finish=null
 $('#bar').classList.remove('counting')
}
function countdown(seconds,token){
 const ms=seconds*1000
 const end=performance.now()+ms
 const bar=$('#bar')
 const pulse=$('#pulse')
 pulse.textContent='等待 '+seconds+' 秒'
 if(ms>=100){
  bar.classList.add('counting')
  motion=bar.animate([{transform:'scaleX(0)'},{transform:'scaleX(1)'}],{duration:ms,fill:'forwards'})
 }
 return new Promise(resolve=>{
  finish=resolve
  // The countdown only paints the remaining time. It never gates the next request.
  function arm(remaining){
   if(remaining<=2147483647)wakeup=setTimeout(resetBar,remaining)
   else wakeup=setTimeout(()=>arm(Math.max(0,end-performance.now())),86400000)
  }
  arm(ms)
  if(ms<1000)return
  const paint=()=>{
   const remain=end-performance.now()
   if(remain<=0||generation!==token)return
   pulse.textContent=remain>=86400000?Math.floor(remain/86400000)+'天 '+new Date(remain).toISOString().slice(11,16):remain>=60000?new Date(remain).toISOString().slice(11,19):'剩余 '+formatElapsed(remain)
  }
  paint()
  timer=setInterval(paint,seconds>120?1000:100)
 })
}
let ctx,alarm,watch,watchExpiry,alarmEnd,alarmEpoch=0
const playing=new Set()
async function enableSound(){
 ctx??=new AudioContext()
 await Promise.race([ctx.resume(),pause(3000)])
 if(ctx.state!=='running')throw Error('请允许播放声音，点击试听后再开始。')
}
function tone(full,limit=Infinity){
 const now=ctx.currentTime
 const notes=full?[659,831,988,1319,988,1319]:[659,988]
 notes.forEach((pitch,i)=>{
  const t=now+i*.19,o=ctx.createOscillator(),g=ctx.createGain()
  if(t>=limit)return
  playing.add(o);o.onended=()=>{playing.delete(o);o.disconnect();g.disconnect()}
  o.frequency.value=pitch;o.type='triangle'
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.32,t+.02)
  g.gain.exponentialRampToValueAtTime(.0001,t+.36)
  o.connect(g).connect(ctx.destination);o.start(t);o.stop(Math.min(t+.37,limit))
 })
}
$('#preview').onclick=async()=>{try{await enableSound();tone(true)}catch(e){say(e.message)}}
function silence(){
 alarmEpoch++;clearInterval(alarm);clearTimeout(alarmEnd)
 for(const source of playing){source.stop();source.disconnect()}
 playing.clear()
 $('#silence').hidden=true;$('#preview').disabled=false;document.title='12306抢票助手'
}
$('#silence').onclick=silence
function paid(id){
 if(watch!==id)return
 watch=null;clearTimeout(watchExpiry);silence()
 document.title='待支付 · 12306抢票助手'
 say('已进入官网支付页，请核对订单并付款。')
 $('#silence').hidden=false
 $('#preview').disabled=true
 const epoch=alarmEpoch,deadline=Date.now()+60000
 alarmEnd=setTimeout(silence,60000)
 ctx.resume().then(()=>{
  if(epoch!==alarmEpoch)return
  const limit=ctx.currentTime+Math.max(0,deadline-Date.now())/1000
  function ring(){
   if(epoch!==alarmEpoch)return
   if(Date.now()>=deadline||ctx.currentTime>=limit)return silence()
   tone(true,limit)
  }
  alarm=setInterval(ring,2400);ring()
 }).catch(()=>{if(epoch===alarmEpoch){silence();say('订单待支付，请检查浏览器声音权限。')}})
}
function watchPayment(id){
 watch=id;clearTimeout(watchExpiry)
 watchExpiry=setTimeout(()=>{watch=null},1800000)
}
chrome.tabs.onUpdated.addListener((id,change,t)=>{
 if(watch===id&&/^https:\/\/kyfw\.12306\.cn\/otn\/payOrder\//.test(change.url||t.url||''))paid(id)
})
let legs=[],leg=0,raw=[],loginTab,checking=false
const seatList=['商务座','一等座','二等座','软卧','硬卧','硬座','高级软卧','动卧','一等卧','二等卧','软座','无座','特等座','优选一等座']
const groups=[
 ['车次类型',['高速(G)','高速(T)','高速(K)','动车(D)','城际(C)','市郊(S)','普速(Z)','普速(N)','普速(V)','旅游(Y)']],
 ['车组类型',['复兴号','智能动车','动感号']],['车次席别',seatList]
]
function head(){
 const row=el('div','','thead grid')
 for(const h of ['车次','出发','到达','历时','状态 / 起售'])row.append(el('b',h))
 return row
}
function queueText(){
 const chosen=raw.filter(x=>selected.has(x.key))
 $('#queue').textContent=chosen.length?'已选队列 · '+chosen.map(x=>x.train+' '+x.from+' → '+x.to+' '+(x.sale||x.time)).join(' ｜ '):''
}
function chooseLeg(i){
 if(legs[leg]?.route===route&&raw.length)legs[leg].choices=[...selected]
 leg=i;route=legs[i].route;raw=legs[i].raw
 $('#legs').hidden=legs.length!==2
 for(const [n,id] of ['#outbound','#inbound'].entries()){
  $(id).classList.toggle('current',i===n)
  $(id).textContent=(n?'返程':'去程')+' · '+(legs[n]?.raw.length||0)+' 趟'
 }
 selected=new Set(legs[i].choices||[]);seats.clear();people=[];names.clear()
 $('#auto').checked=$('#hb').checked=false
 $('#people').textContent='勾选车次后读取常用乘车人';$('#seats').textContent='按所选车次展示'
 updateFilter()
}
$('#outbound').onclick=()=>chooseLeg(0)
$('#inbound').onclick=()=>chooseLeg(1)
function criteria(){
 return all('.group').map(group=>[...group.querySelectorAll(':checked')].map(x=>x.value))
}
function filtered(list){return filterByCriteria(list,route.time,criteria())}
function updateFilter(){
 for(const g of all('.group'))g.querySelector('button').classList.toggle('current',!g.querySelector(':checked'))
 if(!route||!legs.length)return
 rows=filtered(raw)
 for(const k of selected)if(!rows.some(r=>r.key===k))selected.delete(k)
 $('#auto').checked=false
 if(!selected.size){names.clear();people=[];$('#people').textContent='请先勾选车次'}
 options();turn(1)
 if(!rows.length){say(emptyMessage());return}
 if(legs[leg].preview){
  const ref=legs[leg].reference
  say(route.from[0]+' → '+route.to[0]+'　'+route.date+'　'+(ref?'参考 '+ref+' 的班次，目标日时刻表未确认。':'目标日时刻表预览。')+'共 '+rows.length+' 趟。预计时间按实际上车站推算，以铁路公布为准。')
  return
 }
 say(route.from[0]+' → '+route.to[0]+'　'+route.date+'　官网 '+raw.length+' 趟，筛选后 '+rows.length+' 趟。请核对实际出发和到达站。')
}
for(const [title,items] of groups){
 const g=el('div','','group'),reset=el('button','全部','current')
 g.append(el('b',title),reset)
 reset.onclick=()=>{for(const x of g.querySelectorAll('input'))x.checked=false;updateFilter()}
 for(const item of items){
  const l=el('label'),x=el('input');x.type='checkbox';x.value=item;x.onchange=updateFilter;l.append(x,item);g.append(l)
 }
 $('#filters').append(g)
}
$('#date').onchange=()=>{if($('#back').value<$('#date').value)$('#back').value=$('#date').value;clear()}
function saleTime(r){
 if(Number.isFinite(r.saleAt))return r.saleAt
 const m=(r.sale||'').match(/(?:(\d+)月(\d+)日)?(\d{1,2})[点:](\d{1,2})/)
 if(!m)return 0
 const now=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'})
 const pad=n=>String(n).padStart(2,'0')
 const date=m[1]?(Number(now.slice(0,4))+(+m[1]===1&&now.slice(5,7)==='12'?1:0))+'-'+pad(m[1])+'-'+pad(m[2]):now
 return Date.parse(date+'T'+pad(m[3])+':'+pad(m[4])+':00+08:00')
}
function nextSale(){
 const times=raw.filter(x=>selected.has(x.key)).map(saleTime).filter(t=>t>Date.now())
 return times.length?Math.max(.001,(Math.min(...times)-Date.now())/1000):0
}
async function waitForSale(token){
 const targets=raw.filter(x=>selected.has(x.key))
 if(targets.length!==selected.size||!targets.every(x=>saleTime(x)>Date.now()))return
 const seconds=nextSale()
 if(seconds>0){
  say('抢票队列等待开售 · '+targets.map(r=>r.train+' '+r.sale).join(' ｜ '))
  await countdown(seconds,token)
 }
}
// Reading the session must never launch, reload or close a tab.
async function railwayTabs(){
 const tabs=await chrome.tabs.query({url:['https://kyfw.12306.cn/*','https://www.12306.cn/*']})
 return tabs.filter(t=>t.url?.startsWith('https://kyfw.12306.cn/')||t.url?.startsWith('https://www.12306.cn/'))
}
function findQuery(tabs){
 const matching=tabs.filter(t=>t.url.startsWith(url))
 return matching.find(t=>t.id===tab)||matching.find(t=>t.id===Number(location.hash.slice(1)))||matching[0]
}
async function readSession(){
 const tabs=await railwayTabs()
 const page=findQuery(tabs)||tabs.find(t=>t.url.startsWith('https://kyfw.12306.cn/'))
 let result
 if(page){
  try{result=await exec(page.id,'login')}catch{}
 }
 if(typeof result!=='boolean')result=await railway('login')
 if(result!==true){
  for(const t of tabs.filter(x=>x.url.startsWith('https://www.12306.cn/'))){
   if(await exec(t.id,'home').catch(()=>false))return 'home'
  }
 }
 if(typeof result!=='boolean')throw Error('无法核实官网会话')
 return result
}
async function loadChoices(){
 if(tab){
  try{await ready(tab);return await call('init')}catch{}
 }
 // Load only public station and schedule metadata without displaying the query page.
 const read=async link=>{
  const response=await fetch(link,{credentials:'include',signal:AbortSignal.timeout(10000)})
  if(!response.ok)throw Error('无法读取官网站名和日期，请重试。')
  return response.text()
 }
 const html=await read(url)
 const src=html.match(/src=["']([^"']*\/station_name\.js[^"']*)["']/i)?.[1]
 const source=new URL(src||'/otn/resources/js/framework/station_name.js',url)
 if(source.origin!==new URL(url).origin)throw Error('官网站名地址异常。')
 const stations=(await read(source.href)).split('@').slice(1).map(x=>x.split('|').slice(1,5)).filter(x=>/^[A-Z]{3}$/.test(x[1]))
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'})
 const published=html.match(/var\s+fullDateArr\s*=\s*\[([^\]]+)\]/)?.[1].match(/\d{4}-\d{2}-\d{2}/g)
 const dates=published?.length?published:Array.from({length:15},(_,i)=>shiftDay(today,i))
 const times=['00002400','00000600','06001200','12001800','18002400'].map(x=>[x,x.replace(/(..)(..)(..)(..)/,'$1:$2--$3:$4')])
 return {stations,dates,times}
}
async function ensureTab(){
 const page=findQuery(await railwayTabs())||await chrome.tabs.create({url,active:false})
 tab=page.id
 await ready(tab)
}
function setTheme(dark){
 document.documentElement.classList.toggle('dark',dark)
 $('#theme').textContent=dark?'浅色模式':'深色模式'
 try{localStorage.setItem('theme',dark?'dark':'light')}catch{}
}
$('#theme').onclick=()=>setTheme(!document.documentElement.classList.contains('dark'))
try{setTheme(localStorage.getItem('theme')==='dark')}catch{}
const auth=$('#auth'),loginUrl='https://kyfw.12306.cn/otn/resources/login.html'
let opening=false,lastCheck=0
function markOnline(){
 online=true;lastCheck=Date.now()
 $('#login').classList.remove('offline')
 $('#login').textContent='●  12306 已登录'
 if(auth.open){auth.close();document.title='12306抢票助手'}
}
async function goLogin(){
 if(opening||!auth.open)return
 opening=true
 try{
  const existing=(await chrome.tabs.query({url:loginUrl+'*'})).find(t=>t.url?.startsWith(loginUrl))
  if(!auth.open)return
  if(existing){
   loginTab=existing.id
   await chrome.windows.update(existing.windowId,{focused:true})
   await chrome.tabs.update(loginTab,{active:true})
  }else loginTab=(await chrome.tabs.create({url:loginUrl,active:true})).id
  $('#authMessage').textContent='请在铁路 12306 官网完成登录，返回助手后会自动检测。'
 }catch{$('#authMessage').textContent='未能打开官网，请手动登录 12306 后点击重新检测。'}
 finally{opening=false}
}
$('#goLogin').onclick=goLogin
auth.oncancel=e=>e.preventDefault()
function promptLogin(){
 online=false
 $('#login').textContent='●  未登录'
 $('#login').classList.add('offline')
 $('#start').disabled=true
 $('#authTitle').textContent='您尚未登录 12306'
 say('您尚未登录 12306，请登录后继续。')
 if(!auth.open){auth.showModal();document.title='请登录 · 12306抢票助手'}
 $('#authMessage').textContent='点击“前往官网登录”登录，返回助手后自动检测。'
}
function uncertain(){
 lastCheck=Date.now()
 $('#login').textContent='登录状态待核实'
 $('#login').classList.add('offline')
 const message='暂时无法核实登录状态，请检查网络或点击同步账号。'
 if(auth.open){$('#authTitle').textContent='登录状态待核实';$('#authMessage').textContent=message}
 else say(message)
}
async function requireLogin(){
 try{
  const ok=await readSession()
  if(ok){
   markOnline()
   if(ok==='home')$('#login').textContent='●  官网首页已登录'
   return true
  }
  promptLogin()
 }catch{uncertain()}
 return false
}
async function checkReturn(force=false){
 if(checking||loading||running||document.hidden)return
 if(!force&&!auth.open&&Date.now()-lastCheck<30000)return
 checking=true
 try{
  const ok=await readSession()
  if(loading||running)return
  lastCheck=Date.now()
  if(!ok){promptLogin();return}
  if(auth.open||!online){await sync();return}
  markOnline()
  if(ok==='home')$('#login').textContent='●  官网首页已登录'
 }catch{if(!running&&!loading)uncertain()}
 finally{checking=false}
}
$('#retryLogin').onclick=()=>checkReturn(true)
addEventListener('focus',()=>checkReturn(true))
document.addEventListener('visibilitychange',()=>checkReturn(true))
chrome.runtime?.onMessage?.addListener(m=>{if(m.op==='checkSession')checkReturn(true)})
setInterval(()=>checkReturn(),5000)
function fitStations(){
 for(const input of all('.station input')){
  const length=Math.max(1,Array.from(input.value).length)
  const font=Math.max(14,Math.min(21,Math.floor((input.clientWidth-32)/length)))
  input.style.fontSize=font+'px'
 }
}
addEventListener('resize',fitStations)
sync()
