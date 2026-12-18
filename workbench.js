const tabsBox=$('tabs')
let nameTimer
const nameTip=document.createElement('div')
nameTip.id='nameTip';nameTip.hidden=true;document.body.append(nameTip)
function hideName(){clearTimeout(nameTimer);nameTip.hidden=true}
function showName(el,name){
 hideName()
 nameTimer=setTimeout(()=>{
 if(!el.isConnected||!el.matches(':hover'))return
 let r=el.getBoundingClientRect()
 nameTip.textContent=name;nameTip.hidden=false
 nameTip.style.left=Math.min(r.left,innerWidth-nameTip.offsetWidth-12)+'px'
 nameTip.style.top=(r.bottom+5)+'px'
 },300)
}
tabsBox.addEventListener('scroll',hideName)
function drawTabs(reset=false){
 tabsBox.replaceChildren()
 tabsBox.hidden=reset||!docs.length
 document.body.classList.toggle('many',!tabsBox.hidden)
 if(tabsBox.hidden)return
 docs.forEach((d,i)=>{
 let tab=document.createElement('div'),open=document.createElement('button'),close=document.createElement('button')
 open.textContent=(docs.length>1?title(i)+'  ':'')+d.name;open.setAttribute('aria-label',d.name)
 open.onmouseenter=()=>showName(open,d.name)
 open.onmouseleave=hideName
 open.onmousedown=hideName
 open.onclick=()=>{
 let dest=pages.findIndex(p=>p.d===i&&p.id===d.last)
 if(dest<0)dest=pages.findIndex(p=>p.d===i)
 if(dest<0)return warn('该文件在当前页面中已无内容')
 switchDocument(dest)
 }
 close.title='关闭 '+d.name;close.innerHTML=icon('x');close.onclick=()=>closeSource(i)
 tab.onmousedown=e=>{if(e.button===1)e.preventDefault()}
 tab.onmouseup=e=>{if(e.button===1){e.preventDefault();actionClose()}}
 function actionClose(){if($('busy').hidden&&!document.querySelector('dialog[open]'))closeSource(i)}
 tab.append(open,close);tabsBox.append(tab)
 })
}
function syncTabs(){
 if(tabsBox.hidden||!pages.length)return
 let currentPage=current(),d=origin(currentPage)
 d.last=currentPage.id
 if(!grid&&side&&rail.source!==currentPage.d)syncSidebar()
 let tab=tabsBox.children[currentPage.d]
 if(!tab||tab.classList.contains('on'))return
 tabsBox.querySelector('.on')?.classList.remove('on');tab.classList.add('on')
 tab.scrollIntoView({block:'nearest',inline:'nearest'})
}
function closeSource(i,confirmed=false){
 let reindex=p=>p.d>i?{...p,d:p.d-1}:p
 let files=docs.filter((_,j)=>j!==i).map(d=>({...d,items:d.items.map(reindex)}))
 let next=pages.filter(p=>p.d!==i).map(reindex)
 if(!next.length){
  if(native)return window.webkit.messageHandlers.closeWindow.postMessage(true)
  return actions.home()
 }
 if(!confirmed&&changed){
 let ids=new Set(docs[i].items.map(p=>p.id))
 let expected=expectedPages().filter(p=>p.key===docs[i].key||(!p.key&&ids.has(p.id)))
 if(differs(pages.filter(p=>p.d===i),expected))return msg('关闭此文件？','此文件有未导出的修改。','关闭文件',()=>closeSource(i,true))
 }
 let pos=next.findIndex(p=>p.id===current().id)
 let ids=next.filter(p=>selected.has(p.id)).map(p=>p.id)
 commit(next,pos<0?Math.min(at,next.length-1):pos,files,ids,'关闭文件')
 warn('已关闭文件，可撤销')
}
actions.retain=()=>{
 let next=pages.filter(p=>selected.has(p.id))
 if(!next.length||next.length===pages.length)return
 commit(next,0,docs,[],'保留所选页面');warn('已保留 '+next.length+' 页，可撤销')
}
