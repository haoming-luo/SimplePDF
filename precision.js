// Recover typeset word spacing from the rendered line, not the browser's
// substitute font. Only accept unambiguous gaps close to the measured edges.
function wordEdges(sheet,node){
 const span=node.parentNode,r=span.pdfRun
 if(!r||r.math||r.text.length>500)return
 if(r.edges)return r.edges
 const edges=r.edges=new Map(),canvas=sheet.querySelector(':scope > canvas')
 if(!canvas)return edges
 const box=sheet.getBoundingClientRect(),s=canvas.width/box.width
 const x=Math.floor(r.x*s),y=Math.floor((r.y-r.h*.78)*s)
 const w=Math.ceil(r.width*s),h=Math.ceil(r.h*s*.88)
 if(w<3||h<4||w*h>500000)return edges
 const data=canvas.getContext('2d').getImageData(x,y,w,h).data
 const gaps=[]
 let start=-1
 for(let i=0;i<w;i++){
  let ink=false
  for(let j=0;j<h;j++){
   const p=4*(j*w+i)
   if(data[p+3]>100&&data[p]+data[p+1]+data[p+2]<640){ink=true;break}
  }
  if(!ink&&start<0)start=i
  if(ink&&start>=0){
   if(start>0&&i-start>=h*.17)gaps.push({start,end:i})
   start=-1
  }
 }
 const bounds=span.getBoundingClientRect(),range=document.createRange()
 const spaces=[...node.data.matchAll(/\s+/gu)]
 for(const [index,m] of spaces.entries()){
  range.setStart(node,m.index);range.setEnd(node,m.index+m[0].length)
  const b=range.getBoundingClientRect(),mid=((b.left+b.right)/2-bounds.left)*w/bounds.width
  const nearest=gaps.filter(g=>Math.abs((g.start+g.end)/2-mid)<h*.65)
  const gap=spaces.length===gaps.length?gaps[index]:nearest.length===1?nearest[0]:null
  if(!gap||Math.abs((gap.start+gap.end)/2-mid)>h)continue
  edges.set(m.index,(x+gap.start)/s)
  edges.set(m.index+m[0].length,(x+gap.end)/s)
 }
 // Interpolate within each word, so a narrow final letter or punctuation
 // cannot land beyond the corrected end of that word.
 edges.set(0,r.x);edges.set(node.length,r.x+r.width)
 const stops=[...edges.keys()].sort((a,b)=>a-b)
 for(let k=1;k<stops.length;k++){
  const i=stops[k-1],j=stops[k]
  if(j-i<2||edges.get(j)<=edges.get(i))continue
  range.setStart(node,i);range.setEnd(node,j)
  const b=range.getBoundingClientRect()
  if(!b.width)continue
  for(let p=i+1;p<j;p++){
   range.setEnd(node,p)
   edges.set(p,edges.get(i)+(edges.get(j)-edges.get(i))*range.getBoundingClientRect().width/b.width)
  }
 }
 return edges
}
function pdfCaret(sheet,node,offset){
 const run=node.parentNode.pdfRun
 const position=wordEdges(sheet,node)?.get(offset)??(run.x+run.width*offset/node.length)
 return {node,offset,position}
}
// Resolve the nearest glyph, never the surrounding whole-page container.
function textPoint(sheet,x,y,cell,previous){
 const box=sheet.getBoundingClientRect()
 // Keep the current baseline through the gap between lines. Switch only
 // after entering the next line, in either drag direction.
 const prior=previous?.node.parentElement?.pdfRun
 if(prior&&!prior.math&&sheet.contains(previous.node)){
  const center=box.top+prior.y-prior.h*.32
  if(Math.abs(y-center)<prior.h*.84)y=center
 }
 const candidates=[]
 for(let span of sheet.querySelectorAll('.txt span')){
 let node=span.firstChild
 if(cell&&!cell.has(node))continue
 if(node?.nodeType!==3||!node.data.trim())continue
 let r=span.getBoundingClientRect()
 const run=span.pdfRun
 if(run)r=new DOMRect(box.left+run.x,box.top+run.y-run.h*.82,run.width,run.h)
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
 const edges=wordEdges(sheet,match)
 const bounds=match.parentNode.getBoundingClientRect()
 best=Infinity
 for(let j=0;j<match.length;){
 let k=j+(match.data.codePointAt(j)>65535?2:1)
 range.setStart(match,j);range.setEnd(match,k)
 let b=range.getBoundingClientRect()
 for(let [i,edge] of [[j,b.left],[k,b.right]]){
 if(run){
  edge=box.left+(edges?.get(i)??(run.x+(edge-bounds.left)*run.width/bounds.width))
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
 runs.push({span,x:p?p.x:r.left-box.left,end:p?p.x+p.width:r.right-box.left,y:p?p.baseline??p.y:r.top+r.height*.82-box.top,h:p?.h||r.height})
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
// Find whitespace corridors across the selected rows. Captions are often
// split into many short font runs; measure occupied space, not run counts.
function selectionLane(layout,a,b,h){
 const top=Math.min(a.y,b.y)-h*.52,bottom=Math.max(a.y,b.y)+h*.52
 const rows=layout.runs.filter(r=>r.y>=top&&r.y<=bottom&&r.end>r.x)
 const width=layout.box?.width
 rows.sort((u,v)=>u.x-v.x)
 const min=Math.min(a.x,b.x),max=Math.max(a.x+a.width,b.x+b.width)
 let left=-Infinity,right=Infinity,edge=rows[0]?.x
 let best=Infinity
 for(const r of rows){
  const gap=r.x-edge
  if(gap>=h*.68&&(r.x<=min+.01||edge>=max-.01)){
   const mid=(edge+r.x)/2
   const before=rows.filter(q=>q.end<mid),after=rows.filter(q=>q.x>mid)
   // Reject ordinary word spaces unless the same gutter separates
   // overlapping blocks on multiple lines.
   const paired=before.filter(u=>after.some(v=>Math.abs(u.y-v.y)<h*.85))
   const span=rows.reduce((m,q)=>Math.max(m,q.end),0)-rows[0].x
   const broad=edge-rows[0].x>span*.17&&rows.some(q=>q.end-r.x>span*.17)
   const score=Math.abs(mid/width-.5)
   if(broad&&score<.18&&score<best&&(gap>=h*.94||paired.some(u=>Math.abs(u.y-paired[0].y)>h*.75))){
    best=score
    left=mid<min?mid:-Infinity
    right=mid>max?mid:Infinity
   }
  }
  edge=Math.max(edge,r.end)
 }
 // A figure or equation may interrupt the gutter. Use recurring aligned
 // margins above and below it, without cutting through a full-width row.
 if(width&&(max<=width*.5||min>=width*.5)){
  const mid=width*.5
  const neighbors=layout.runs.filter(q=>q.y>=top-h*12&&q.y<=bottom+h*12)
  if(neighbors.filter(q=>q.end<=mid&&q.end>mid-width*.05&&q.x<width*.33).length>=2&&
     neighbors.filter(q=>q.x>=mid&&q.x<mid+width*.05&&q.end>width*.67).length>=2&&
     !rows.some(q=>q.x<mid-h&&q.end>mid+h)){
   if(max<=mid)return {left:-Infinity,right:mid}
   return {left:mid,right:Infinity}
  }
 }
 return {left,right}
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
// Snap only partial words. Keep the raw anchor intact for reversals and
// for a drag returning to the original word.
function phraseEdges(sheet,a,b){
 const ra=a.node.parentElement?.pdfRun,rb=b.node.parentElement?.pdfRun
 if(!ra||!rb||ra.math||rb.math)return [a,b]
 const reverse=ra===rb?a.offset>b.offset:Math.abs(ra.y-rb.y)>.5*Math.max(ra.h,rb.h)?ra.y>rb.y:ra.x>rb.x
 const [first,last]=reverse?[b,a]:[a,b]
 const token=/[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{M}\d]+(?:['’\-][\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{M}\d]+)*/gu
 const words=n=>[...n.data.matchAll(token)]
 const starts=words(first.node),ends=ra===rb?starts:words(last.node)
 if(ra===rb&&starts.filter(m=>m.index<last.offset&&m.index+m[0].length>first.offset).length<2)return [a,b]
 function snap(point,list,left){
  const m=list.find(m=>m.index<point.offset&&point.offset<m.index+m[0].length)
  if(!m||!/[\p{L}]/u.test(m[0]))return point
  return pdfCaret(sheet,point.node,left?m.index:m.index+m[0].length)
 }
 const result=[snap(first,starts,true),snap(last,ends,false)]
 return reverse?result.reverse():result
}
function selectWord(d){
 const {start,sheet}=d,{node,offset}=start,span=node.parentNode
 if(!span.isConnected||!span.pdfRun||!span.closest('.txt'))return
 const word=[...node.data.matchAll(/[\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{M}\d]+(?:['’\-][\p{L}\p{M}\d]+)*/gu)]
  .find(m=>m.index<=offset&&offset<=m.index+m[0].length)
 if(!word)return
 const i=word.index,j=i+word[0].length
 paintWord(sheet,node,i,j,d.x)
}
function paintWord(sheet,node,i,j,clientX){
 const span=node.parentNode,r=span.pdfRun,edges=wordEdges(sheet,node),bounds=span.getBoundingClientRect()
 if(!bounds.width)return
 const part=document.createRange()
 part.setStart(node,i);part.setEnd(node,j)
 const b=part.getBoundingClientRect()
 const left=edges?.get(i)??(r.x+(b.left-bounds.left)*r.width/bounds.width)
 const right=edges?.get(j)??(r.x+(b.right-bounds.left)*r.width/bounds.width)
 if(clientX!=null){
  const x=clientX-sheet.getBoundingClientRect().left
  if(x<left-1||x>right+1)return
  getSelection().setBaseAndExtent(node,i,node,j)
 }
 paintSelection({sheet,start:{node,offset:i,position:left}},{node,offset:j,position:right})
}
reader.addEventListener('pointerdown',e=>{
 if(e.button!==0||(e.altKey&&tool)||e.pointerType==='touch'||tool==='pen'||e.target.closest('.mark,.pdfLink'))return
 let sheet=e.target.closest('.sheet')
 if(!sheet||(!e.target.closest('.txt')&&e.target!==sheet))return
 if(e.target===sheet&&tool)return
 let cell=liveTables.nodes(sheet,e)
 let start=textPoint(sheet,e.clientX,e.clientY,cell)
 if(!start||(!e.target.closest('span')&&(tool||start.distance>14)))return
 e.preventDefault();e.stopImmediatePropagation()
 deselect();reader.focus({preventScroll:true})
 at=anchor=sheet.index;selected=new Set([current().id]);sync()
 clearColumns();clearVisual();getSelection().removeAllRanges()
 textDrag={start,sheet,cell,id:e.pointerId,x:e.clientX,y:e.clientY,exact:e.altKey}
 reader.setPointerCapture(e.pointerId)
},true)
function extendText(e){
 let d=textDrag
 if(!d||e.pointerId!==d.id)return
 const distance=Math.hypot(e.clientX-d.x,e.clientY-d.y)
 if(!d.dragged&&distance<2)return
 d.dragged=true
 // Commit what was painted on the last move. A release can report a
 // different location (or the press coordinates) without another move.
 if(e.type==='pointerup'&&d.end)return
 let sheet=document.elementFromPoint(e.clientX,e.clientY)?.closest('.sheet')||d.sheet
 const within=d.cell&&sheet===d.sheet&&liveTables.nodes(sheet,e)?.has(d.start.node)
 let end=textPoint(sheet,e.clientX,e.clientY,within?d.cell:null,d.end||d.start)
 if(!end||!d.start.node.isConnected)return
 const exact=d.exact||e.altKey||d.cell||sheet!==d.sheet
 if(d.end?.node===end.node&&d.end.offset===end.offset&&exact===d.lastExact)return
 d.lastExact=exact
 d.end=end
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
 const [from,to]=exact?[d.start,end]:phraseEdges(sheet,d.start,end)
 getSelection().setBaseAndExtent(from.node,from.offset,to.node,to.offset)
 paintSelection({...d,start:from},to)
}
reader.addEventListener('pointermove',extendText)
reader.addEventListener('pointerup',e=>{
 if(!textDrag||textDrag.id!==e.pointerId)return
 const d=textDrag
 extendText(e);textDrag=null
 if(!tool&&!d.cell&&!d.dragged)selectWord(d)
 if(tool==='highlight')highlightSelection()
})
for(const event of ['lostpointercapture','pointercancel']){
 reader.addEventListener(event,e=>{if(textDrag?.id===e.pointerId)textDrag=null})
}
// A click already selects the word on pointerup. A second word selection
// on dblclick can replace a completed drag in WebKit.
reader.addEventListener('dblclick',e=>{
 if(e.target.closest('.txt')&&!getSelection().isCollapsed)e.preventDefault()
},true)
