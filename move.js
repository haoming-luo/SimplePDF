let slot=document.createElement('div');slot.id='slot';slot.hidden=true;document.body.append(slot)
function gap(box,x,y){
 let b=box.getBoundingClientRect()
 if(!b.width||!b.height||x<b.left||x>b.right||y<b.top||y>b.bottom){slot.hidden=true;return null}
 let best=Infinity,r,index
 for(let tile of box.children){
 let a=tile.getBoundingClientRect()
 if(a.bottom<b.top||a.top>b.bottom)continue
 let cost=box===rail?Math.abs(y-a.top-a.height/2):Math.max(0,Math.abs(y-a.top-a.height/2)-a.height/2)*8+Math.abs(x-a.left-a.width/2)
 if(cost<best){best=cost;r=a;index=tile.index}
 }
 if(!r)return null
 let col=box===rail,after=col?y>r.top+r.height/2:x>r.left+r.width/2
 let v=col?[r.left,after?r.bottom+4:r.top-7,r.width,3]:[after?r.right+10:r.left-12,r.top,3,r.height]
 ;['left','top','width','height'].forEach((k,i)=>slot.style[k]=v[i]+'px')
 let pos=index+Number(after)
 let tip=slot.firstChild||slot.appendChild(document.createElement('b'))
 tip.textContent=pos===pages.length?'放到文档末尾':'插到第 '+(pos+1)+' 页前'
 tip.style.left=clamp(v[0]+v[2]/2,76,innerWidth-76)+'px'
 tip.style.top=clamp(v[1]-34,8,innerHeight-40)+'px'
 slot.hidden=false;return pos
}
function pick(i,e){
 if(e.shiftKey){
 if(!grid&&!e.metaKey&&!e.ctrlKey)selected.clear()
 for(let j=Math.min(anchor,i);j<=Math.max(anchor,i);j++)selected.add(pages[j].id)
 }else{
 let id=pages[i].id
 if(!grid&&!(e.metaKey||e.ctrlKey))selected.clear()
 if(grid&&selected.has(id)){selected.delete(id);anchor=i;goto(i,true);return}
 if(selected.has(id)&&selected.size>1){selected.delete(id);i=pages.findIndex(p=>selected.has(p.id))}
 else selected.add(id)
 anchor=i
 }
 goto(i,true)
}
function beginDrag(e,el,box){
 if(e.button!==0||drag)return
 let d=drag={x:e.clientX,y:e.clientY,pos:null,box,el}
 el.setPointerCapture(e.pointerId)
 el.onpointermove=f=>{
 if(d!==drag)return
 d.x=f.clientX;d.y=f.clientY
 if(!d.ghost&&Math.hypot(d.x-e.clientX,d.y-e.clientY)>6){
 if(!selected.has(el.item.id)){selected=new Set([el.item.id]);sync()}
 let g=d.ghost=document.createElement('div');g.id='ghost';g.classList.toggle('stack',selected.size>1)
 let im=el.querySelector('.thumb').cloneNode(true)
 im.style.width='100%';im.style.height='auto';g.style.width='112px';g.append(im)
 let count=document.createElement('b');count.textContent=selected.size;g.append(count);document.body.append(g)
 for(let tile of box.children)tile.classList.toggle('moved',selected.has(tile.item.id))
 function tick(){
 if(d!==drag)return
 let rect=box.getBoundingClientRect(),delta=d.y<rect.top+54?d.y-rect.top-54:d.y>rect.bottom-54?d.y-rect.bottom+54:0
 if(delta)box.scrollTop+=clamp(delta*.32,-21,21)
 g.style.left=d.x-55+'px';g.style.top=d.y-35+'px'
 d.pos=gap(box,d.x,d.y)
 requestAnimationFrame(tick)
 }
 tick()
 }
 if(d.ghost)d.pos=gap(box,d.x,d.y)
 }
 el.onpointerup=f=>{
 if(d!==drag)return
 let pos=d.ghost?gap(box,f.clientX,f.clientY):null
 stopDrag()
 if(!d.ghost){el.focus({preventScroll:true});pick(el.index,f);return}
 if(pos===null)return
 let rest=p=>!selected.has(p.id),group=pages.filter(p=>!rest(p)),left=pages.slice(0,pos).filter(rest)
 let next=[...left,...group,...pages.slice(pos).filter(rest)]
 if(next.every((p,i)=>p===pages[i]))return
 let before=new Map([...box.children].map(n=>[n.item.id,n.getBoundingClientRect()]))
 commit(next,left.length,docs,group.map(p=>p.id))
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
 for(let n of box.children){
 let start=before.get(n.item.id),end=n.getBoundingClientRect()
 if(end.bottom<0||end.top>innerHeight)continue
 let dx=start.left-end.left,dy=start.top-end.top
 n.animate(selected.has(n.item.id)?[{transform:'scale(.91)',opacity:.55},{transform:'scale(1)',opacity:1}]:[{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],{duration:240,easing:'cubic-bezier(.2,.75,.25,1)'})
 }
 }
 el.onpointercancel=stopDrag
}
function stopDrag(){
 drag?.ghost?.remove();drag=null;slot.hidden=true;all('.moved').forEach(n=>n.classList.remove('moved'))
}
window.addEventListener('blur',()=>{stopDrag();clearDrop()})
let external=null
function quickTarget(x,y){
 return !pages.length&&document.elementFromPoint(x,y)?.closest('[data-start]')
}
function clearDrop(){all('.over').forEach(n=>n.classList.remove('over'));$('drop').hidden=true;slot.hidden=true;external=null}
window.ondragover=e=>{
 e.preventDefault()
 if(document.querySelector('dialog[open]')||!$('busy').hidden)return
 if(!Array.from(e.dataTransfer.types).includes('Files'))return
 e.dataTransfer.dropEffect='copy'
 if(!pages.length){
 let target=quickTarget(e.clientX,e.clientY)||document.querySelector('.hero')
 for(let n of all('.hero,[data-start]'))n.classList.toggle('over',n===target)
 return
 }
 external=pages.length?gap(grid?board:rail,e.clientX,e.clientY):null
 $('drop').hidden=external!=null
 $('target').textContent=pages.length?'松开以追加到文档末尾':'松开以打开 PDF'
}
window.ondragleave=e=>{if(!e.relatedTarget)clearDrop()}
window.ondrop=e=>{
 e.preventDefault();let pos=external??pages.length;clearDrop()
 if(document.querySelector('dialog[open]'))return
 let files=[...e.dataTransfer.files];if(files.length){start=quickTarget(e.clientX,e.clientY)?.dataset?.start||'';addFiles(files,pos)}
}
function menuAt(e,el){
 e.preventDefault()
 if(!selected.has(el.item.id))pick(el.index,{})
 let m=$('context');m.replaceChildren()
 for(let [k,name] of [['relocate','移动到…'],['extract','提取所选页面'],['rotate','逆时针旋转'],['copy','复制页面'],['remove','删除页面']]){
 let b=document.createElement('button');b.textContent=name;b.onclick=()=>{m.hidden=true;action(k)};m.append(b)
 }
 m.hidden=false;m.style.left=Math.min(innerWidth-m.offsetWidth-6,e.clientX)+'px';m.style.top=Math.min(innerHeight-m.offsetHeight-6,e.clientY)+'px'
}
window.addEventListener('pointerdown',e=>{if(!e.target.closest('#context'))$('context').hidden=true;if(!e.target.closest('#palette,[data-do=color]'))$('palette').hidden=true})
actions.all=()=>{selected=new Set(grid&&selected.size===pages.length?[]:pages.map(p=>p.id));sync()}
actions.remove=()=>{if(selected.size>=pages.length)return warn('请至少保留一页');commit(pages.filter(p=>!selected.has(p.id)))}
actions.copy=()=>{
 let extra=pages.filter(p=>selected.has(p.id)).map(p=>({...p,id:++uid}))
 let pos=pages.findLastIndex(p=>selected.has(p.id))+1
 commit([...pages.slice(0,pos),...extra,...pages.slice(pos)],pos,docs,extra.map(p=>p.id))
}
actions.extract=()=>{actions.split();document.querySelector('[data-range=selected]').click()}
window.addEventListener('keydown',e=>{
 if(e.isComposing||document.querySelector('dialog[open]')||!$('busy').hidden)return
 if(e.key==='Escape'){
 if(drag)return stopDrag()
 if(!$('search').hidden)return actions.closeSearch()
 if(document.body.classList.contains('focus'))return actions.focus()
 setTool('');deselect();$('context').hidden=$('palette').hidden=true;return
 }
 if(e.target.matches('input,textarea,select'))return
 let key=e.key.toLowerCase()
 if(e.metaKey||e.ctrlKey){
 let k={o:'open',s:'split',f:'find',z:e.shiftKey?'redo':'undo',a:'all','=':'in','+':'in','-':'out',0:'fit'}[key]
 if(k&&(pages.length||k==='open')){e.preventDefault();action(k)}return
 }
 if(!pages.length)return
 if(key==='delete'||key==='backspace'){e.preventDefault();if(active)eraseMark();else if(grid)actions.remove()}
 if(active&&key.startsWith('arrow')){
 e.preventDefault();let {i,index}=active,ls=pages[i].marks.slice(),m={...ls[index]},d=dims(pages[i]),step=e.shiftKey?10:1
 m.x=clamp(m.x+(Number(key==='arrowright')-Number(key==='arrowleft'))*step/d.w,0,1-m.w)
 m.y=clamp(m.y+(Number(key==='arrowdown')-Number(key==='arrowup'))*step/d.h,0,1-m.h)
 ls[index]=m;change(i,ls,index);return
 }
 if(!grid&&rail.contains(document.activeElement)&&['arrowup','arrowdown'].includes(key)){
 e.preventDefault();goto(at+(key==='arrowup'?-1:1));rail.children[at].focus({preventScroll:true});return
 }
 if(grid&&key.startsWith('arrow')){
 e.preventDefault()
 let span=getComputedStyle(board).gridTemplateColumns.split(' ').length
 let next=clamp(at+({arrowleft:-1,arrowright:1,arrowup:-span,arrowdown:span}[key]||0),0,pages.length-1)
 if(e.shiftKey)pick(next,e);else goto(next,true)
 board.children[next].focus({preventScroll:true});return
 }
 if(key==='arrowright')actions.next()
 if(key==='arrowleft')actions.prev()
 if(key==='enter'&&grid)actions.read()
 if((key==='pagedown'||key==='pageup')&&!grid){e.preventDefault();reader.scrollBy(0,(key==='pageup'?-1:1)*reader.clientHeight*.88)}
})
