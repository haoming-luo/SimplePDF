// Resolve the nearest glyph, never the surrounding whole-page container.
function textPoint(sheet,x,y,cell){
 const box=sheet.getBoundingClientRect()
 const candidates=[]
 for(let span of sheet.querySelectorAll('.txt span')){
 let node=span.firstChild
 if(cell&&!cell.has(node))continue
 if(node?.nodeType!==3||!node.data.trim())continue
 let r=span.getBoundingClientRect()
 const run=span.pdfRun
 if(run)r=new DOMRect(box.left+run.x,r.top,run.width,r.height)
 if(!r.width||!r.height)continue
 let dx=Math.max(0,r.left-x,x-r.right),dy=Math.max(0,r.top-y,y-r.bottom)
 candidates.push({node,r,dx,dy})
 }
 if(!candidates.length)return null
 let near=Math.min(...candidates.map(c=>c.dy)),best=Infinity,match
 for(let {node,r,dx,dy} of candidates){
 if(dy>near+1)continue
 let cost=dx+Math.abs(y-r.top-r.height/2)*.25
 if(cost<best){best=cost;match=node}
 }
 let range=document.createRange(),offset=0,position
 const run=match.parentNode.pdfRun
 const bounds=match.parentNode.getBoundingClientRect()
 best=Infinity
 for(let j=0;j<match.length;){
 let k=j+(match.data.codePointAt(j)>65535?2:1)
 range.setStart(match,j);range.setEnd(match,k)
 let b=range.getBoundingClientRect()
 for(let [i,edge] of [[j,b.left],[k,b.right]]){
 if(run){
  edge=box.left+run.x+(edge-bounds.left)*run.width/bounds.width
 }
 let distance=Math.hypot(edge-x,b.top+b.height/2-y)
 if(distance<best){best=distance;offset=i;position=edge-box.left}
 }
 j=k
 }
 return {node:match,offset,distance:best,position}
}
// Keep the native selection for keyboard/copy support. Mask only runs
// separated from both endpoints by a stable column boundary.
let textDrag,columnMask
function clearColumns(){
 if(!columnMask)return
 for(let span of columnMask.excluded)span.classList.remove('outsideColumn')
 columnMask=null
}
document.addEventListener('selectionchange',()=>{
 let sel=getSelection()
 if(columnMask&&(sel.isCollapsed||sel.anchorNode!==columnMask.anchor||sel.focusNode!==columnMask.focus))clearColumns()
})
function columnLayout(sheet){
 let runs=[],box=sheet.getBoundingClientRect()
 for(let span of sheet.querySelectorAll('.txt span')){
 let r=span.getBoundingClientRect()
 if(!span.textContent.trim()){span.classList.add('spaceOnly');continue}
 if(!r.width||!r.height)continue
 const p=span.pdfRun
 runs.push({span,x:p?p.x:r.left-box.left,end:p?p.x+p.width:r.right-box.left,y:r.top+r.height/2-box.top,h:r.height})
 }
 runs.sort((a,b)=>a.y-b.y)
 return {runs,box}
}
function verticalRules(sheet,layout){
 // Sample just once per drag, not on every pointer move.
 let src=sheet.querySelector('canvas')
 if(!src)return []
 let c=document.createElement('canvas')
 c.width=Math.min(src.width,1400);c.height=Math.min(src.height,900)
 let ctx=c.getContext('2d')
 ctx.drawImage(src,0,0,c.width,c.height)
 let pixels=ctx.getImageData(0,0,c.width,c.height).data
 let rules=[],sx=layout.box.width/c.width,sy=layout.box.height/c.height
 for(let x=1;x<c.width-1;x++){
 let start=0,gap=0
 for(let y=0;y<=c.height;y++){
 let i=(y*c.width+x)*4
 if(y<c.height&&pixels[i]+pixels[i+1]+pixels[i+2]<666&&pixels[i+3]>128){gap=0;continue}
 if(++gap<3&&y<c.height)continue
 if((y-start-gap+1)*sy>35)rules.push({x:x*sx,top:start*sy,bottom:(y-gap+1)*sy})
 start=y+1
 }
 }
 return rules
}
function selectColumn(d,end,sheet){
 if(d.sheet!==sheet||d.start.node===end.node){clearColumns();return}
 let layout=d.layout??=columnLayout(sheet)
 let {runs}=layout
 let a=runs.find(r=>r.span===d.start.node.parentNode),b=runs.find(r=>r.span===end.node.parentNode)
 if(!a||!b||Math.abs(a.y-b.y)<.6*Math.min(a.h,b.h)){clearColumns();return}
 if(columnMask?.anchor===d.start.node&&columnMask.focus===end.node)return
 clearColumns()
 let top=Math.min(a.y,b.y),bottom=Math.max(a.y,b.y),h=Math.min(a.h,b.h)
 let lines=runs.filter(r=>r.y>=top-h*.45&&r.y<=bottom+h*.45)
 let left=-Infinity,right=Infinity
 function boundary(x){
 if(x<Math.min(a.x,b.x))left=Math.max(left,x)
 if(x>Math.max(a.end,b.end))right=Math.min(right,x)
 }
 if(!lines.some(r=>r.end<Math.min(a.x,b.x)||r.x>Math.max(a.end,b.end)))return
 layout.rules??=verticalRules(sheet,layout)
 for(let rule of layout.rules)if(rule.top<=top&&rule.bottom>=bottom)boundary(rule.x)
 // A wide, uninterrupted gutter also works on borderless tables.
 let sorted=lines.slice().sort((u,v)=>u.x-v.x),edge=sorted[0].end
 const gutter=sheet.querySelector('.txt')?.hasMath ? .85 : 1.45
 for(let run of sorted.slice(1)){
 if(run.x-edge>gutter*h){
 let mid=(run.x+edge)/2
 let before=lines.filter(r=>r.end<mid),after=lines.filter(r=>r.x>mid)
 if(before.some(u=>after.some(v=>Math.abs(u.y-v.y)<.8*h)))boundary(mid)
 }
 edge=Math.max(edge,run.end)
 }
 let excluded=[]
 for(let r of runs){
 if(r.end<=left||r.x>=right){r.span.classList.add('outsideColumn');excluded.push(r.span)}
 }
 columnMask={anchor:d.start.node,focus:end.node,excluded}
}
reader.addEventListener('pointerdown',e=>{
 if(e.button!==0||e.altKey||e.pointerType==='touch'||tool==='pen'||e.target.closest('.mark,.pdfLink')||e.detail>=2)return
 let sheet=e.target.closest('.sheet')
 if(!sheet||!e.target.closest('.txt'))return
 let cell=liveTables.nodes(sheet,e)
 let start=textPoint(sheet,e.clientX,e.clientY,cell)
 if(!start||(!e.target.closest('span')&&(tool||start.distance>14)))return
 e.preventDefault();e.stopImmediatePropagation()
 deselect();reader.focus({preventScroll:true})
 at=anchor=sheet.index;selected=new Set([current().id]);sync()
 clearColumns();getSelection().removeAllRanges()
 textDrag={start,sheet,cell,id:e.pointerId,x:e.clientX,y:e.clientY}
 reader.setPointerCapture(e.pointerId)
},true)
function extendText(e){
 let d=textDrag
 if(!d||e.pointerId!==d.id||Math.hypot(e.clientX-d.x,e.clientY-d.y)<2)return
 let sheet=document.elementFromPoint(e.clientX,e.clientY)?.closest('.sheet')||d.sheet
 const within=d.cell&&sheet===d.sheet&&liveTables.nodes(sheet,e)?.has(d.start.node)
 let end=textPoint(sheet,e.clientX,e.clientY,within?d.cell:null)
 if(!end||!d.start.node.isConnected)return
 if(within){
  if(!columnMask||columnMask.anchor!==d.start.node||columnMask.focus!==end.node){
   clearColumns()
   const excluded=[]
   for(const span of sheet.querySelectorAll('.txt span')){
    if(!d.cell.has(span.firstChild)){span.classList.add('outsideColumn');excluded.push(span)}
   }
   columnMask={anchor:d.start.node,focus:end.node,excluded}
  }
 }else selectColumn(d,end,sheet)
 getSelection().setBaseAndExtent(d.start.node,d.start.offset,end.node,end.offset)
 paintSelection(d,end)
}
reader.addEventListener('pointermove',extendText)
reader.addEventListener('pointerup',e=>{
 if(!textDrag)return
 extendText(e);textDrag=null
 if(tool==='highlight')highlightSelection()
})
reader.addEventListener('lostpointercapture',()=>textDrag=null)
