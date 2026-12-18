function redrawChanges(prior){
 for(let [i,p] of pages.entries()){
 if(prior[i]===p)continue
 let el=reader.children[i],tile=rail.children[i]
 el.item=p;paintMarks(el)
 if(tile){
 tile.item=p
 let src=tile.querySelector('img')?.src
 if(src)paintThumb(tile,src)
 }
 }
 $('doc').lastChild.textContent=pages.length+' 页'+(changed?' · 已修改':'')
 historyLabels();btn('undo').disabled=!historyStack.length;btn('redo').disabled=!future.length
 sync()
}
const keys={t:'text',i:'image',p:'pen',h:'highlight'}
const apple=navigator.platform.includes('Mac')
for(let [key,actionName] of Object.entries(keys)){
 let b=btn(actionName),shortcut=(apple?'⌘⇧':'Ctrl+Shift+')+key.toUpperCase()
 b.title=b.textContent.trim()+'（'+shortcut+'）'
 b.setAttribute('aria-label',b.title)
 b.dataset.hint=b.title

 b.setAttribute('aria-keyshortcuts',(apple?'Meta':'Control')+'+Shift+'+key)
}
window.addEventListener('keydown',e=>{
 if(!pages.length||e.altKey||!e.shiftKey||(apple?(!e.metaKey||e.ctrlKey):(!e.ctrlKey||e.metaKey))||e.isComposing||e.repeat||e.target.closest('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]'))return
 let k=keys[e.key.toLowerCase()]
 if(k){e.preventDefault();e.stopImmediatePropagation();if(grid)actions.read();action(k)}
},true)
function selectedLines(){
 let sel=getSelection()
 if(!sel.rangeCount||sel.isCollapsed||!reader.contains(sel.anchorNode)||!reader.contains(sel.focusNode))return []
 let range=sel.getRangeAt(0),lines=[]
 for(let span of reader.querySelectorAll('.txt span')){
 if(span.classList.contains('outsideColumn'))continue
 let n=span.firstChild
 if(!n||n.nodeType!==3||!range.intersectsNode(n))continue
 let part=document.createRange()
 part.setStart(n,n===range.startContainer?range.startOffset:0)
 part.setEnd(n,n===range.endContainer?range.endOffset:n.length)
 let rect=part.getBoundingClientRect(),str=part.toString()
 if(!str.trim()||!rect.height||!rect.width)continue
 let sheet=span.closest('.sheet'),last=lines.at(-1)
 let same=last&&last.sheet===sheet&&Math.abs(last.top-rect.top)<.48*Math.max(rect.height,last.height)
 if(!same){
 lines.push({sheet,top:rect.top,left:rect.left,right:rect.right,height:rect.height,text:str,rects:[rect]})
 }else{
 let gap=rect.left-last.right
 last.text+=(gap>rect.height*.17?' ':'')+str
 last.right=rect.right
 last.rects.push(rect)
 }
 }
 return lines
}
function cleanText(s){
 return s.replace(/[\u00ad\u200b\ufeff]/g,'').replace(/\s+/g,' ').trim()
 .replace(/([\p{Script=Han}，。；：、？！“”‘’（）《》]) +(?=[\p{Script=Han}，。；：、？！“”‘’（）《》])/gu,'$1')
 .replace(/^（\s*([0-9０-９]+)\s*）\s*/,'（$1）')
 .replace(/ +([,.;:!?，。；：？！、])/g,'$1')
 .replace(/\b(?:[A-Za-z] ){3,}[A-Za-z]\b/g,m=>m.replaceAll(' ',''))
}
function listStart(s){
 return /^(?:[（(]\s*(?:[0-9０-９]{1,3}|[一二三四五六七八九十百]+|[a-zA-Z])\s*[）)]|[0-9０-９]{1,3}[.．、)）](?![0-9０-９])|[一二三四五六七八九十百]+、|[①-⑳•●▪◆◦]|[-–—]\s+)/u.test(s)
}
function median(a){
 let v=a.slice().sort((a,b)=>a-b)
 return v[Math.floor((v.length-1)/2)]
}
function paragraphText(lines){
 let rows=lines.map(l=>({...l,text:cleanText(l.text)})).filter(l=>l.text)
 let out=''
 for(let [i,line] of rows.entries()){
 let str=line.text,prev=rows[i-1]
 if(prev){
 let h=Math.max(prev.height,line.height),dy=line.top-prev.top
 let local=rows.slice(Math.max(0,i-6),i+6).filter(r=>r.sheet===line.sheet&&Math.abs(r.height-line.height)<.28*h)
 let gaps=local.slice(1).map((r,j)=>r.top-local[j].top).filter(g=>g>.55*h&&g<2.4*h)
 let pitch=median(gaps)||1.22*h
 let edge=Math.max(...local.map(r=>r.right))
 let left=median(local.map(r=>r.left))??line.left
 let indent=line.left-left,shift=line.left-prev.left
 let short=edge-prev.right>h*1.5
 let stop=/[。！？.!?：:；;][”’」）》)]?$/.test(prev.text)
 let list=listStart(str),same=prev.sheet===line.sheet
 let section=same&&(dy>Math.max(1.55*h,1.32*pitch)||dy<-.6*h)
 let fontChange=prev.height/line.height>1.22||line.height/prev.height>1.22
 let endList=listStart(prev.text)&&shift<-.15*h&&shift>-1.6*h&&edge-prev.right>.8*h
 let newPara=same&&(endList||fontChange||stop&&(short||indent>1.2*h&&shift>.8*h)||short&&shift<-.85*h&&!listStart(prev.text))
 if(list)out+='\n'
 else if(section)out+='\n\n'
 else if(newPara)out+='\n'
 else if(/[a-z]{3,}-$/.test(out)&&/^[a-z]/.test(str))out=out.slice(0,-1)
 else if(!/[\p{Script=Han}，。；：、？！“‘（《]$/u.test(out)&&!/^[\p{Script=Han}，。；：、？！）》,.!?]/u.test(str))out+=' '
 }
 out+=str
 }
 return out
}
document.addEventListener('copy',e=>{
 if(!e.clipboardData||e.target.closest?.('textarea,input,[contenteditable]')||grid)return
 let text=paragraphText(selectedLines())
 if(!text)return
 e.preventDefault();e.clipboardData.setData('text/plain',text)
})
function highlightSelection(){
 let lines=selectedLines()
 if(!lines.length)return false
 let prior=pages,marks=new Map()
 let c=document.createElement('canvas');c.width=c.height=4
 let ctx=c.getContext('2d');ctx.fillStyle=(color==='#182439'?'#ffdb15':color)+'77';ctx.fillRect(0,0,4,4)
 let src=c.toDataURL()
 for(let line of lines){
 let el=line.sheet,r=el.getBoundingClientRect()
 if(!marks.has(el.index))marks.set(el.index,[])
 let runs=[]
 for(let q of line.rects){
 let last=runs.at(-1)
 if(last&&Math.abs(q.left-last.right)<q.height*.45&&Math.abs(q.top-last.top)<q.height*.22)last.right=q.right
 else runs.push({left:q.left,right:q.right,top:q.top,bottom:q.bottom})
 }
 for(let q of runs){
 let x=clamp((q.left-r.left)/r.width,0,1),y=clamp((q.top-r.top)/r.height,0,1)
 let w=clamp((q.right-r.left)/r.width,0,1)-x,h=clamp((q.bottom-r.top)/r.height,0,1)-y
 if(w>0&&h>0)marks.get(el.index).push({textInk:true,src,x,y,w,h})
 }
 }
 checkpoint('文字高亮')
 pages=pages.map((p,i)=>marks.has(i)?{...p,marks:[...p.marks,...marks.get(i)]}:p)
 getSelection().removeAllRanges();syncDirty();redrawChanges(prior)
 return true
}
btn('highlight').addEventListener('mousedown',e=>{if(selectedLines().length)e.preventDefault()})
actions.highlight=()=>{
 deselect()
 if(highlightSelection())return
 setTool(tool==='highlight'?'':'highlight')
}
let selecting=false
reader.addEventListener('pointerdown',e=>{selecting=e.pointerType==='touch'&&!e.altKey&&tool==='highlight'&&e.button===0&&!!e.target.closest('.txt span')},true)
window.addEventListener('pointerup',()=>{
 if(!selecting)return
 selecting=false
 requestAnimationFrame(()=>{if(tool==='highlight')highlightSelection()})
})
window.addEventListener('pointercancel',()=>selecting=false)
