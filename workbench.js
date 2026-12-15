const tabsBox=$('tabs')
function drawTabs(reset=false){
 tabsBox.replaceChildren()
 tabsBox.hidden=reset||docs.length<2
 document.body.classList.toggle('many',!tabsBox.hidden)
 if(tabsBox.hidden)return
 docs.forEach((d,i)=>{
 let tab=document.createElement('div'),open=document.createElement('button'),close=document.createElement('button')
 open.textContent=title(i)+'  '+d.name;open.title=d.name
 open.onclick=()=>{
 let dest=pages.findIndex(p=>p.d===i&&p.id===d.last)
 if(dest<0)dest=pages.findIndex(p=>p.d===i)
 if(dest<0)return warn('该文件在当前页面中已无内容')
 goto(dest,grid)
 }
 close.title='关闭 '+d.name;close.innerHTML=icon('x');close.onclick=()=>closeSource(i)
 tab.append(open,close);tabsBox.append(tab)
 })
}
function syncTabs(){
 if(tabsBox.hidden||!pages.length)return
 let currentPage=current(),d=origin(currentPage)
 d.last=currentPage.id
 let tab=tabsBox.children[currentPage.d]
 if(!tab||tab.classList.contains('on'))return
 tabsBox.querySelector('.on')?.classList.remove('on');tab.classList.add('on')
 tab.scrollIntoView({block:'nearest',inline:'nearest'})
}
function closeSource(i){
 let reindex=p=>p.d>i?{...p,d:p.d-1}:p
 let files=docs.filter((_,j)=>j!==i).map(d=>({...d,items:d.items.map(reindex)}))
 let next=pages.filter(p=>p.d!==i).map(reindex)
 if(!next.length)return actions.home()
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
