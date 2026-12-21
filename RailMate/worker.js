chrome.action.onClicked.addListener(async tab=>{
 const url=chrome.runtime.getURL('desk.html')
 const old=(await chrome.tabs.query({})).find(x=>x.url?.startsWith(url))
 if(old){await chrome.windows.update(old.windowId,{focused:true});await chrome.tabs.update(old.id,{active:true});await chrome.runtime.sendMessage({op:'checkSession'}).catch(()=>{});return}
 await chrome.tabs.create({url:url+'#'+tab.id})
})
