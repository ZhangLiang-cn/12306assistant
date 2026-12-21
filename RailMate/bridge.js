// Executed in the isolated world of the user's railway tab.
async function railway(op,d={}){
 const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],text=x=>x?.textContent.trim()||''
 const shown=x=>!!x?.getClientRects().length&&getComputedStyle(x).visibility!=='hidden'
 const fail=error=>({error})
 const post=async path=>(await fetch('/otn/'+path,{method:'POST',body:new URLSearchParams(),signal:AbortSignal.timeout(12000)})).json()
 const sleep=n=>new Promise(r=>setTimeout(r,n))
 const blocked=()=>all('.dhtmlx_modal_box,.dhtmlx-alert,.nc-container,#loginForm,.login-panel,.yzm,#J-login,#nc_1_wrapper,.mask-login').some(shown)
 try{
 if(op==='home')return document.body.innerText.includes('退出')
 if(op==='login'){
  const r=await fetch('https://kyfw.12306.cn/otn/login/checkUser',{method:'POST',credentials:'include',cache:'no-store',body:new URLSearchParams(),signal:AbortSignal.timeout(8000)})
  if(r.status===401||r.url.includes('/resources/login.html'))return false
  if(!r.ok)return fail('官网暂时无法核实登录状态')
  const flag=(await r.json())?.data?.flag
  if([true,'true',1,'1'].includes(flag))return true
  if([false,'false',0,'0'].includes(flag))return false
  return fail('官网未返回有效登录状态')
 }
 // Read only the published timetable fields. No order tokens leave this tab.
 if(op==='schedule'){
  const config=all('script:not([src])').map(x=>x.textContent).join('\n')
  const path=config.match(/CLeftTicketUrl\s*=\s*['"](leftTicket\/query[A-Za-z]*)['"]/)?.[1]
  if(!path)return []
  const params=new URLSearchParams({'leftTicketDTO.train_date':d.date,'leftTicketDTO.from_station':d.from[1],'leftTicketDTO.to_station':d.to[1],purpose_codes:d.student?'0X00':'ADULT'})
  const response=await fetch('/otn/'+path+'?'+params,{cache:'no-store',credentials:'same-origin',headers:{'X-Requested-With':'XMLHttpRequest',Accept:'application/json, text/javascript, */*; q=0.01'},signal:AbortSignal.timeout(6500)})
  if(!response.ok)return []
  const json=await response.json()
  const data=json.data
  if(!json.status||!Array.isArray(data?.result))return []
  const timetable=[]
  for(const line of data.result){
   const v=line.split('|'),train=v[3],from=data.map?.[v[6]],to=data.map?.[v[7]],time=v[8],arrive=v[9],duration=v[10]
   if(!from||!to||!train||!/^\d{2}:\d{2}$/.test(time))continue
   const flags=(v[46]||'').split('#'),tags=[]
   if(flags[0]==='5')tags.push('智能动车组')
   if(flags[1]==='1')tags.push('复兴号')
   const kinds={20:'优选一等座',21:'高级软卧',23:'软卧',24:'软座',25:'特等座',26:'无座',28:'硬卧',29:'硬座',30:'二等座',31:'一等座',32:'商务座',33:'动卧'}
   const seats=Object.entries(kinds).filter(([n])=>v[n]&&v[n]!=='--'&&v[n]!=='-').map(([,name])=>({name}))
   timetable.push({train,from,to,time,arrive,duration,tags,seats,key:[train,time,from,to].join(' '),note:(v[1]||'').replace(/<[^>]*>|\s/g,''),stamp:v[55]||'',fromCode:v[6]})
  }
  return timetable
 }
 if(op==='people'){
  const people=(await post('confirmPassenger/getPassengerDTOs')).data?.normal_passengers
  if(!people?.length)return fail('未读取到乘车人，请同步账号并检查官网。')
  return people.map(p=>({name:p.passenger_name,type:p.passenger_type_name,adult:String(p.passenger_type)==='1',student:String(p.passenger_type)==='3'||p.if_preferential==='Y'}))
 }
 if(op==='init'){
  const src=all('script[src]').find(x=>x.src.includes('/station_name.js'))?.src
  if(!src)return fail('官网站名表未加载，请重试。')
  const stations=(await (await fetch(src)).text()).split('@').slice(1).map(x=>x.split('|').slice(1,5)).filter(x=>/^[A-Z]{3}$/.test(x[1]))
  const days=all('#date_range li span:first-child').map(text).filter(x=>/^\d\d-\d\d$/.test(x))
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'})
  const year=Number(today.slice(0,4))
  return {stations,dates:days.map(x=>(year+(x<today.slice(5)&&today.slice(5,7)==='12'&&x.startsWith('01')?1:0))+'-'+x),times:all('#cc_start_time option').map(x=>[x.value,text(x)])}
 }
 if(location.pathname.includes('/payOrder/'))return 'paidPage'
 if(op!=='hbfill'&&blocked())return fail('官网要求验证或显示提示，请查看官网。')
 if(op==='hbfill'){
  if(!location.pathname.endsWith('/lineUp_toPay.html'))return 'wait'
  const list=all('#passenge_list input.chose-pass-dom')
  if(!list.length)return 'wait'
  const label=x=>x.closest('label')?.title?.trim()
  if(list.some(x=>x.checked&&!d.names.includes(label(x))))return fail('候补已有其他乘车人，请手动检查。')
  for(const name of d.names){
   const found=list.filter(x=>label(x)===name)
   if(found.length!==1||found[0].disabled)return fail('请手动核对候补乘车人。')
   if(!found[0].checked){found[0].click();return 'wait'}
  }
  if(!d.send)return 'ready'
  if(all('#slide_passcode .nc_scale,.nc_scale').some(shown))return fail('请在官网完成候补验证。')
  const cards=all('#ticket_card_list .ticket-card')
  const card=cards[0]
  const date=text(card?.querySelector('.ticket-date')).replace(/年|月/g,'-').replace('日','')
  const types=all('#on_chick_passenger .typetext')
  if(cards.length!==1||text(card.querySelector('.ticket-number'))!==d.train||
     text(card.querySelector('.ticket-info-txt span'))!==d.seat||
     card.querySelector('.ticket-station-start .ticket-station-name')?.title!==d.actualFrom||
     card.querySelector('.ticket-station-end .ticket-station-name')?.title!==d.actualTo||
     !date.startsWith(d.date)||!text($('#dafaultTime'))||$('#contact_train')?.checked||
     types.length!==d.names.length||types.some(x=>text(x)!==(d.student?'学生票':'成人票'))||
     !shown($('#toPayBtn')))return fail('请在官网核对候补车次、票种和兑现截止时间后提交。')
  $('#toPayBtn').click();return 'sent'
 }
 if(['query','book','hb'].includes(op)){
  const ticket=$(d.student?'#sf2':'#sf1')
  if(op==='query'){
   if(!$('#dc')?.checked)$('#dc').click()
   if(!ticket.checked)ticket.click()
  }
  if(!$('#dc')?.checked||!ticket.checked||$('#autoSubmit')?.checked||$('#auto_query')?.checked)return fail('请检查官网票种和自动提交设置。')
  const fields={'#fromStation':d.from[1],'#fromStationText':d.from[0],'#toStation':d.to[1],'#toStationText':d.to[0],'#queryLeftForm #train_date':d.date,'#cc_start_time':d.time}
  const rows=()=>all('#queryLeftTable tr[id^=ticket_]')
  const btn=$('#query_ticket')
  if(!shown(btn)||btn.classList.contains('btn-disabled')||text(btn)!=='查询')return fail('官网正在查询或当前页面不可用。')
  if(op==='query'){
   for(const [s,v] of Object.entries(fields))$(s).value=v
   const old=new Set(rows())
   const noService=()=>{
    const content=document.body.innerText.replace(/\s+/g,'')
    const line='从'+d.from[0]+'到'+d.to[0]+'的列车'
    return content.includes('未找到'+line)||content.includes('没有找到'+line)||
     /共计0个车次|没有查询到.{0,32}(车次|列车)|没有符合.{0,25}(车次|列车)|当前未找到从.{1,18}到.{1,18}的列车/.test(content)
   }
   let previouslyEmpty=noService()
   btn.click()
   let busy=btn.classList.contains('btn-disabled')
   let ready=false
   const deadline=performance.now()+20000
   while(performance.now()<deadline){
    if(['0.01','ultra','max'].includes(d.power)){
     // Wake on results or button state changes, with a fallback for missed updates.
     await new Promise(resolve=>{
      const observer=new MutationObserver(done)
      const timer=setTimeout(done,400)
      function done(){clearTimeout(timer);observer.disconnect();resolve()}
      observer.observe(btn,{attributes:true,attributeFilter:['class']})
      observer.observe($('#queryLeftTable'),{childList:true})
     })
    }else await sleep(d.power==='30'?500:250)
    if(blocked())return fail('请处理官网提示或验证。')
    const current=rows()
    if(btn.classList.contains('btn-disabled')){
     busy=true
     if(!current.length){
      const empty=noService()
      if(empty&&!previouslyEmpty)return []
      previouslyEmpty=empty
     }
     continue
    }
    if(current.some(x=>!old.has(x))){ready=true;break}
    if((busy||!previouslyEmpty)&&noService())return []
   }
   if(!ready)return fail('官网查询超时，未能确认是否有车次。请稍后重试。')
   if(rows().some(x=>old.has(x)))return fail('官网结果未完整更新，已暂停。')
  }
  if(Object.entries(fields).some(([s,v])=>$(s).value!==v))return fail('官网查询条件已改变。')
  const result=[]
  for(const row of rows()){
   const train=text(row.querySelector('.number')),time=text(row.querySelector('.start-t')),hm=time.replace(':','')
   const [from,to]=[...row.querySelectorAll('.cdz strong')].map(text)
   if(!train||!from||!to)continue
   const buy=[...row.querySelectorAll('td:last-child a')].find(x=>shown(x)&&text(x)==='预订')
   const seats=[],cells=new Map()
   const note=text(row.cells[row.cells.length-1]).replace(/\s/g,'')
   const tags=[...row.querySelectorAll('.train-type-item')].map(x=>x.title)
   const sale=note.match(/(?:\d+月\d+日)?\d{1,2}[点:]\d{1,2}分?(?:起售|开售)/)?.[0]||(/起售|开售/.test(note)?note:'')
   const fallback={SWZ:'商务座',TZ:'特等座',GG:'优选一等座',ZY:'一等座',ZE:'二等座',GR:'高级软卧',RW:'软卧',YW:'硬卧',RZ:'软座',YZ:'硬座',WZ:'无座'}
   for(const cell of [...row.cells].slice(1)){
    const label=cell.getAttribute('aria-label')||''
    const m=label.match(/次列车，(.+?)(?:票价([\d.]+)元)?，余票(.+?)$/)
    const name=m?.[1]||fallback[cell.id.split('_')[0]],left=m?.[3]||text(cell)
    if(!name||!left||left==='--'||left==='-')continue
    const hb=left==='候补'&&cell.getAttribute('role')==='button'
    cells.set(name,cell)
    seats.push({name,price:m?.[2]||'',left:left==='*'?'待售':left,hb,qty:buy&&!sale?(left==='有'?99:/^\d+$/.test(left)?Number(left):0):0})
   }
   const key=[train,time,from,to].join(' ')
   if(op==='hb'&&key===d.key&&seats.some(s=>s.name===d.seat&&s.hb)){
    if($('.cart-tlist li'))return fail('官网已有候补需求，未覆盖或提交，请先核对。')
    const cell=cells.get(d.seat),id=cell.getAttribute('hbid')
    if(!shown(cell)||!id)return fail('候补入口不可用，请查看官网。')
    cell.click()
    for(let i=0;i<30;i++){
     await sleep(200)
     const items=all('.cart-tlist li')
     if(items.length===1&&items[0].getAttribute('hbid')===id){
      $('#hbSubmit').click();return true
     }
    }
    return fail('请在官网检查候补需求或身份核验。')
   }
   if(op==='book'&&key===d.key&&buy&&seats.some(s=>s.name===d.seat&&s.qty>=d.names.length)){
    buy.click();return true
   }
   result.push({train,time,key,from,to,tags,sale,note,day:text(row.querySelector(".ls span")),arrive:text(row.querySelector('.cds strong:last-child')),duration:text(row.querySelector('.ls strong')),seats})
  }
  return op!=='query'?fail('预订前余票变化，已暂停。'):result
 }
 if(!location.pathname.includes('/confirmPassenger/'))return 'wait'
 const page=document.body.innerText
 if(!page.includes(d.date)&&!page.includes(d.date.replace('-','年').replace('-','月')+'日'))return 'wait'
 if(!new RegExp('(^|[^A-Z0-9])'+d.train+'(?![A-Z0-9])').test(page)||!page.includes(d.depart)||![d.actualFrom,d.actualTo].every(x=>page.includes(x+'站')))return fail('订单车次、时间或车站不符，请人工检查。')
 const boxes=all('input[id^=normalPassenger_]')
 if(!boxes.length)return 'wait'
 const chosen=d.names.map(name=>boxes.filter(x=>text(x.labels?.[0]||x.nextElementSibling).replace(/[（(](?:成人|学生)[）)]$/,'').trim()===name))
 if(chosen.some(a=>a.length!==1||a[0].disabled)||boxes.some(x=>x.checked&&!chosen.flat().includes(x)))return fail('乘车人缺失、同名或存在额外乘车人，已暂停。')
 if(op==='fill'){
  for(const [x] of chosen)if(!x.checked){x.click();return 'wait'}
 }
 const sels=all('#ticketInfo_id select[id^=seatType_]')
 if(sels.length!==d.names.length)return 'wait'
 const names=[]
 for(const s of sels){
  const id=s.id.split('_')[1]
  names.push($('#passenger_name_'+id)?.value)
  if($('#ticketType_'+id)?.value!==(d.student?'3':'1'))return fail('票种与选择不一致，请在官网确认。')
  const opt=[...s.options].find(x=>!x.disabled&&text(x).split(/[（(\s￥¥]/)[0]===d.seat)
  if(!opt)return fail('无法核对所选席别。')
  if(s.value!==opt.value){
   if(op!=='fill')return fail('席别变化，已暂停。')
   s.value=opt.value;s.dispatchEvent(new Event('change',{bubbles:true}));return 'wait'
  }
 }
 if(!d.names.every(x=>names.includes(x))||chosen.some(([x])=>!x.checked))return fail('订单乘车人不一致。')
 if(op==='fill')return 'ready'
 if(op==='submit'){
  const submit=$('#submitOrder_id.btn92s')
  if(!shown(submit))return 'wait'
  submit.click();return 'submitted'
 }
 if(op==='confirm'){
  const confirm=$('#qr_submit_id.btn92s')
  if(!shown(confirm))return 'wait'
  const summary=$('#checkticketinfo_id')?.innerText||''
  if(!d.names.every(x=>summary.includes(x))||summary.split(d.seat).length-1<d.names.length||/验证码|接受.*调整/.test(summary)||(d.seat!=='无座'&&summary.includes('无座')))return fail('请人工核验官网确认框。')
  confirm.click();return 'confirmed'
 }
 }catch(e){return fail('官网数据暂时不可用，请查看购票页。'+e.message)}
}
