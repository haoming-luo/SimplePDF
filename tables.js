const liveTables=(()=>{
 async function recognize(canvas){
  if(!native)return offlineOCR(canvas)
  let timer
  try{
   return await Promise.race([window.webkit.messageHandlers.recognize.postMessage(canvas.toDataURL('image/jpeg',.96).split(',')[1]),
    new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('OCR timeout')),20000)})])
  }finally{clearTimeout(timer)}
 }
 async function tableOCR(canvas){
  // If OCR bridges a divider, re-read the affected grid without borders.
  // Pack the cells on separate lines to avoid spinning up one worker per cell.
  const grids=geo.scanGrids(canvas)
  const tables=geo.detect(canvas,[],null,grids).slice(0,6),words=await recognize(canvas)
  words.grids=grids
  for(let t of tables){
   let k=canvas.width/1000,H=canvas.height
   let xOf=w=>(w.x+w.w/2)*1000,yOf=w=>(w.y+w.h/2)*H/k
   let inTable=w=>geo.inside(t,xOf(w),yOf(w))
   let current=words.filter(inTable)
   let bridge=current.some(w=>{
    let r=geo.index(t.ys,yOf(w)),c=geo.index(t.xs,xOf(w)),cell=t.map[r][c]
    return w.x*1000<t.xs[cell.c]-2||(w.x+w.w)*1000>t.xs[cell.c+cell.cs]+2
   })
   const occupied=new Set(current.map(w=>t.map[geo.index(t.ys,yOf(w))]?.[geo.index(t.xs,xOf(w))]))
   if(!bridge&&(t.slopes?occupied.size===t.cells.length:current.length>=t.cells.length*.55))continue
   if(t.cells.length<4&&!bridge)continue
   const chunks=[]
   let width=0,height=0
   for(let cell of t.cells){
    if(!bridge&&t.cells.length>40&&occupied.has(cell))continue
    let x=Math.ceil(t.xs[cell.c]*k)+2,y=Math.ceil(t.ys[cell.r]*k)+2
    let w=Math.floor(t.xs[cell.c+cell.cs]*k)-x-2,h=Math.floor(t.ys[cell.r+cell.rs]*k)-y-2
    if(w<8||h<8)continue
    const slope=t.slopes?.[cell.r]||0
    y+=Math.round((x+w/2-canvas.width/2)*slope)
    x-=Math.round((y-(t.ys[0]+t.ys.at(-1))*k/2)*slope)
    chunks.push({x,y,w,h,top:height+12,slope,cell})
    width=Math.max(width,w+24);height+=h+24
   }
   if(!width)continue
   const replacements=new Map()
   for(let start=0;start<chunks.length;){
   const batch=[],base=chunks[start].top-12
   height=0
   while(start<chunks.length){
    const a=chunks[start],end=a.top+a.h+12-base
    if(batch.length&&(end>3800||width*end>4500000))break
    batch.push({...a,top:a.top-base});height=end;start++
   }
   const strip=document.createElement('canvas')
   strip.width=width;strip.height=height
   const ctx=strip.getContext('2d')
   ctx.fillStyle='white';ctx.fillRect(0,0,width,height)
   for(let a of batch){
    ctx.save()
    ctx.translate(12+a.w/2,a.top+a.h/2)
    const pad=t.slopes?Math.min(4,Math.floor(a.h*.08)):0
    ctx.beginPath();ctx.rect(-a.w/2+pad,-a.h/2+pad,a.w-2*pad,a.h-2*pad);ctx.clip()
    ctx.rotate(-Math.atan(a.slope))
    ctx.drawImage(canvas,-a.x-a.w/2,-a.y-a.h/2)
    ctx.restore()
   }
   let results=await recognize(strip).catch(()=>[])
   strip.width=0
   for(let w of results){
    let y=(w.y+w.h/2)*height,a=batch.find(b=>y>=b.top&&y<b.top+b.h)
    if(!a)continue
    if(!replacements.has(a.cell))replacements.set(a.cell,[])
    const fixed=replacements.get(a.cell)
    fixed.push({text:w.text,x:(a.x+w.x*width-12)/canvas.width,y:(a.y+w.y*height-a.top)/H,w:w.w*width/canvas.width,h:w.h*height/H})
   }
   }
   if(!bridge)for(let cell of occupied)replacements.delete(cell)
   if(replacements.size)words.splice(0,words.length,...words.filter(w=>!inTable(w)||
    !replacements.has(t.map[geo.index(t.ys,yOf(w))]?.[geo.index(t.xs,xOf(w))])),...[...replacements.values()].flat())
  }
  return words
 }
 const geo=tableGeometry,transfer=tableTransfer,cache=new WeakMap()
 const handle=$('tableHandle'),bar=$('tableBar'),hint=$('tableHint'),dialog=$('tablePreview')
 let over=null,activeTable=null,dragging=null,boxMode=null,last=null,hoverTimer,busyCopy=false
 const rootOf=el=>el?.querySelector('.txt')
 function wordsOf(sheet){
  const box=sheet.getBoundingClientRect(),k=1000/box.width,words=[]
  if(!Number.isFinite(k))return []
  for(let span of sheet.querySelectorAll('.txt span')){
   let node=span.firstChild
   if(node?.nodeType!==3||!node.data.trim())continue
   const rect=span.getBoundingClientRect()
   if(!rect.width||!rect.height)continue
   let range=document.createRange()
   for(let match of node.data.matchAll(/\S+/gu)){
    let start=match.index,end=start+match[0].length
    range.setStart(node,start);range.setEnd(node,end)
    const r=start===0&&end===node.length?rect:range.getBoundingClientRect()
    words.push({x:(r.left-box.left)*k,r:(r.right-box.left)*k,y:(r.top+r.height/2-box.top)*k,h:r.height*k,text:match[0],node,start,end})
   }
  }
  return words
 }
 function analyze(el){
  const txt=rootOf(el),canvas=el?.querySelector(':scope > canvas')
  if(!txt||!canvas||!el.done)return
  let saved=cache.get(txt)
  if(saved&&saved.count===txt.childElementCount&&saved.scan===txt.classList.contains('ocrLine'))return saved
  let words=wordsOf(el),tables=geo.detect(canvas,words,txt.tableRules,txt.grids)
  saved={tables,words,count:txt.childElementCount,scan:txt.classList.contains('ocrLine'),height:1000*el.offsetHeight/el.offsetWidth}
  cache.set(txt,saved)
  return saved
 }
 function point(sheet,e){
  const b=sheet.getBoundingClientRect(),k=1000/b.width
  return {x:(e.clientX-b.left)*k,y:(e.clientY-b.top)*k}
 }
 function locate(sheet,e,explicit=false){
  let info=analyze(sheet)
  if(!info)return
  let {x,y}=point(sheet,e),t=info.tables.find(t=>geo.inside(t,x,y))
  if(t&&(explicit||t.kind!=='aligned'))return {t,sheet,cell:t.map[geo.index(t.ys,y)][geo.index(t.xs,x)]}
 }
 function nodes(sheet,e){
  let cell=locate(sheet,e)?.cell
  if(cell?.words.length)return cell.nodes??=new Set(cell.words.map(w=>w.node))
 }
 function hide(){
  clearTimeout(hoverTimer);hoverTimer=0;handle.hidden=true;over=null
 }
 function position(){
  let state=activeTable||over
  if(!state)return
  const {sheet,t,range}=state
  if(!sheet.isConnected||sheet.hidden||grid||!rootOf(sheet)){clear();return}
  const r=sheet.getBoundingClientRect(),area=reader.getBoundingClientRect(),s=r.width/1000
  let x=r.left+t.xs[range?.left||0]*s,y=r.top+t.ys[range?.top||0]*s
  let b=r.top+t.ys[range?.bottom||t.rows]*s
  let item=activeTable?bar:handle
  item.hidden=b<area.top||y>area.bottom||!!tool||!!boxMode
  if(item.hidden)return
  let l=activeTable?x:x-26,u=activeTable?y-bar.offsetHeight-7:y-21
  item.style.left=clamp(l,area.left+2,area.right-item.offsetWidth-16)+'px'
  item.style.top=clamp(u,area.top+5,area.bottom-item.offsetHeight-4)+'px'
 }
 function hover(e){
  if(tool||dragging||activeTable||boxMode||e.buttons||e.pointerType==='touch')return
  const sheet=e.target.closest('.sheet')
  if(!sheet||!sheet.done||!getSelection().isCollapsed)return hide()
  last={sheet,clientX:e.clientX,clientY:e.clientY}
  if(hoverTimer)return
  hoverTimer=setTimeout(()=>{
   hoverTimer=0
   if(!last?.sheet.isConnected||dragging||activeTable||boxMode||tool||fastScroll)return
   let hit=locate(last.sheet,last,true)
   if(hit&&hit.t.cells.some(c=>c.text)){
    over=hit;position()
   }else if(over){
    let p=point(last.sheet,last),t=over.t
    if(last.sheet!==over.sheet||Math.abs(p.x-t.xs[0])>65||Math.abs(p.y-t.ys[0])>65)hide()
   }
  },80)
 }
 function clear(){
  hide();bar.hidden=true;hint.hidden=true
  last=null
  activeTable=null;dragging=null;boxMode=null
  reader.classList.remove('tableFrame')
  reader.querySelectorAll('.tableRegion').forEach(n=>n.remove())
 }
 function shade(sheet,x,y,right,bottom){
  let n=sheet.querySelector('.tableRegion')
  if(!n){n=document.createElement('div');n.className='tableRegion';sheet.append(n)}
  const h=sheet.offsetWidth/sheet.offsetHeight
  n.style.cssText='left:'+x/10+'%;top:'+y*h/10+'%;width:'+(right-x)/10+'%;height:'+(bottom-y)*h/10+'%'
 }
 function select(hit,a,b,quiet=false){
  let {sheet,t}=hit
  hide();clearColumns();getSelection().removeAllRanges()
  const range=transfer.range(t,a,b),{left,right,top,bottom}=range
  const full=left===0&&top===0&&right===t.cols&&bottom===t.rows
  activeTable={sheet,t,range,full}
  if(t.cells.some(c=>c.formula))activeTable.rendering=renderMath(sheet,t).catch(()=>{})
  shade(sheet,t.xs[left],t.ys[top],t.xs[right],t.ys[bottom])
  $('tableSize').textContent=(bottom-top)+' × '+(right-left)
  $('tableMore').hidden=true
  $('tableAll').hidden=full
  if(!quiet){
   reader.focus({preventScroll:true});position()
   if(full&&!activeTable.rendering)continuations(activeTable)
  }
 }
 async function renderMath(sheet,t){
  const p=sheet.item,pg=await origin(p).view.getPage(p.n)
  const rotation=(pg.rotate+p.r)%360
  const width=pg.getViewport({scale:1,rotation}).width
  const s=Math.min(4,Math.sqrt(6000000/((t.xs.at(-1)-t.xs[0])*(t.ys.at(-1)-t.ys[0]))))
  const canvas=document.createElement('canvas')
  canvas.width=Math.ceil((t.xs.at(-1)-t.xs[0])*s)
  canvas.height=Math.ceil((t.ys.at(-1)-t.ys[0])*s)
  const viewport=pg.getViewport({scale:s*1000/width,rotation,offsetX:-t.xs[0]*s,offsetY:-t.ys[0]*s})
  await pg.render({canvasContext:canvas.getContext('2d'),viewport,intent:'print'}).promise
  for(let cell of t.cells)if(cell.formula)cropMath(cell,canvas,s,t.xs[0],t.ys[0])
  canvas.width=0
 }
 function cropMath(cell,src,s,ox=0,oy=0){
   const {x,r,y,b}=cell.formula,c=document.createElement('canvas')
   c.width=Math.ceil((r-x)*s)+2;c.height=Math.ceil((b-y)*s)+2
   const ctx=c.getContext('2d')
   ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height)
   ctx.drawImage(src,-Math.round((x-ox)*s)+1,-Math.round((y-oy)*s)+1)
   cell.image=c.toDataURL('image/png')
   cell.imageWidth=Math.round((r-x)*.72)
 }
 function data(state){
  let {t,range,sheet}=state
  for(const cell of t.cells){
   if(!cell.formula||cell.image)continue
   const src=sheet.querySelector(':scope > canvas'),s=src.width/1000
   cropMath(cell,src,s)
  }
  const payload={rows:transfer.slice(t,range),widths:t.xs.slice(range.left,range.right).map((x,i)=>t.xs[range.left+i+1]-x)}
  if(state.rendering)payload.ready=state.rendering.then(()=>{
   payload.rows.forEach((row,i)=>row.forEach((c,j)=>{
    if(c?.image)c.image=t.map[range.top+i][range.left+j].image
   }))
  })
  return payload
 }
 async function send(payload){
  if(busyCopy)return
  busyCopy=true
  try{
   if(payload.ready)await payload.ready
   await transfer.copy(transfer.formats(payload.rows,payload.widths))
   warn('已复制表格 · '+payload.rows.length+' 行 × '+payload.widths.length+' 列')
   if(dialog.open)dialog.close()
   return true
  }catch{warn('复制失败，请重试');return false}
  finally{busyCopy=false}
 }
 function copy(){
  if(activeTable&&activeTable.sheet.isConnected)return send(data(activeTable))
 }
 handle.onclick=()=>{if(over)select(over)}
 $('tableCopy').onclick=copy
 $('tableAll').onclick=()=>select(activeTable)
 $('tableReview').onclick=()=>preview(activeTable)
 $('tableMore').onclick=()=>preview(activeTable,true)
 $('tableQuit').onclick=clear
 reader.addEventListener('pointermove',hover)
 reader.addEventListener('scroll',()=>{hide();position()})
 handle.addEventListener('pointerleave',e=>{if(!reader.contains(e.relatedTarget))hide()})
 reader.addEventListener('pointerleave',e=>{if(!handle.contains(e.relatedTarget))hide()})
 window.addEventListener('resize',position)
 window.addEventListener('pointerdown',e=>{
  if(e.target.closest('#tableBar,#tableHandle,#tablePreview,#context,dialog'))return
  if(boxMode&&reader.contains(e.target))return
  if(e.button===2&&activeTable&&e.target.closest('.sheet')===activeTable.sheet)return
  clear()
 },true)
 window.addEventListener('keydown',e=>{
  if(dialog.open||document.querySelector('dialog[open]'))return
  if(!activeTable&&!boxMode)return
  if(e.key==='Escape'){clear();e.preventDefault();e.stopImmediatePropagation();return}
  if(!activeTable||e.target.closest('input,textarea,[contenteditable]'))return
  if((e.metaKey||e.ctrlKey)&&!e.shiftKey&&e.key.toLowerCase()==='c'){
   e.preventDefault();e.stopImmediatePropagation();copy()
  }
 },true)
 document.addEventListener('copy',e=>{
  if(!activeTable||document.querySelector('dialog[open]')||!e.clipboardData||e.target.closest?.('input,textarea,[contenteditable]'))return
  let d=data(activeTable)
  transfer.event(e,transfer.formats(d.rows,d.widths))
 },true)

 function frame(sheet){
  clear();setTool('');getSelection().removeAllRanges()
  boxMode=sheet;reader.classList.add('tableFrame');hint.hidden=false
 }
 function begin(e){
  if(e.button!==0||e.pointerType==='touch'||tool||e.altKey||e.target.closest('.mark,.pdfLink'))return
  const sheet=e.target.closest('.sheet')
  if(!sheet||!sheet.done)return
  hide()
  const hit=boxMode?null:locate(sheet,e)
  if(!boxMode&&(!hit||!hit.t.cells.some(c=>c.text)))return
  dragging={sheet,hit,id:e.pointerId,start:point(sheet,e),mode:!!boxMode}
  if(boxMode||!e.target.closest('span')&&!hit.cell.words.length){
   e.preventDefault();e.stopImmediatePropagation()
   reader.setPointerCapture(e.pointerId)
   getSelection().removeAllRanges()
  }
 }
 function move(e,done=false){
  let d=dragging
  if(!d||d.id!==e.pointerId)return
  const {sheet,hit,start}=d,{x,y}=point(sheet,e)
  if(done)dragging=null
  if(d.mode){
   let box={x:Math.max(0,Math.min(start.x,x)),r:Math.min(1000,Math.max(start.x,x)),y:Math.max(0,Math.min(start.y,y)),b:Math.min(1000*sheet.offsetHeight/sheet.offsetWidth,Math.max(start.y,y))}
   if(!done){shade(sheet,box.x,box.y,box.r,box.b);return}
   clear()
   let info=analyze(sheet)
   if(!info||box.r-box.x<5||box.b-box.y<5)return
   let t=info.tables.find(t=>geo.inside(t,(box.r+box.x)/2,(box.y+box.b)/2)&&t.kind==='grid'&&t.cells.some(c=>c.text))
   if(t){
    let cells=t.cells.filter(c=>t.xs[c.c+c.cs]>box.x+3&&t.xs[c.c]<box.r-3&&t.ys[c.r+c.rs]>box.y+3&&t.ys[c.r]<box.b-3)
    if(cells.length){
     let a=Math.min(...cells.map(c=>c.r)),b=Math.min(...cells.map(c=>c.c))
     let r=Math.max(...cells.map(c=>c.r)),c=Math.max(...cells.map(c=>c.c))
     select({t,sheet},t.map[a][b],t.map[r][c]);return
    }
   }
   t=geo.frame(info.words,box)
   if(t){select({t,sheet});preview(activeTable)}
   else warn('框内没有可复制的文字，请先识别扫描页')
   return
  }
  let {t,cell}=hit
  if(!geo.inside(t,x,y)&&!d.selecting&&(x<t.xs[0]-10||x>t.xs.at(-1)+10||y<t.ys[0]-10||y>t.ys.at(-1)+10))return
  let r=geo.index(t.ys,clamp(y,t.ys[0],t.ys.at(-1))),c=geo.index(t.xs,clamp(x,t.xs[0],t.xs.at(-1)))
  let end=t.map[r][c]
  if(!d.selecting&&(end===cell||Math.hypot(x-start.x,y-start.y)<5||
    x>t.xs[cell.c]-3&&x<t.xs[cell.c+cell.cs]+3&&y>t.ys[cell.r]-3&&y<t.ys[cell.r+cell.rs]+3))return
  e.preventDefault();e.stopImmediatePropagation()
  textDrag=null;d.selecting=true
  if(!done&&!reader.hasPointerCapture(e.pointerId))reader.setPointerCapture(e.pointerId)
  if(done||d.prev!==end){select(hit,cell,end,!done);d.prev=end}
 }
 reader.addEventListener('pointerdown',begin,true)
 reader.addEventListener('pointermove',e=>move(e),true)
 reader.addEventListener('pointerup',e=>move(e,true),true)
 reader.addEventListener('pointercancel',clear)
 function menu(e,sheet){
  let hit=locate(sheet,e,true),items=[]
  if(hit?.t.cells.some(c=>c.text)){
   if(activeTable?.t===hit.t&&!activeTable.full)items.push(['复制所选单元格',copy])
   if(activeTable?.t!==hit.t&&activeTable)clear()
   items.push(['复制表格',()=>{select(hit);copy()}],['选择整张表格',()=>select(hit)])
  }
  items.push(['框选表格…',()=>frame(sheet)])
  return items
 }
 // Continuation probes are limited to this document, not other open tabs.
 function matches(a,b){
  if(b.cells.some(c=>c.formula)||a.cells.some(c=>c.formula))return false
  if(a.cols!==b.cols||a.kind!==b.kind)return false
  const shift=b.xs[0]-a.xs[0]
  if(Math.abs(shift)>55||a.xs.some((x,i)=>Math.abs(x+shift-b.xs[i])>15))return false
  if(b.carry?.[0]&&!b.carry.every(Boolean))return true
  const first=transfer.slice(a)[0],next=transfer.slice(b)[0]
  // A continued numbered list has data, not a second heading.
  const number=c=>/^\d+$/.test(c?.text.trim())?Number(c.text):null
  const last=number(transfer.slice(a).at(-1)[0])
  if(last!==null&&number(next[0])===last+1)return true
  if(a.slopes&&b.slopes&&a.cols>=3&&!next[0]?.text&&next.some(c=>c?.text))return true
  if(a.openEnd&&b.openStart||transfer.sameHeader(first,next))return true
  // Two different text headings are stronger evidence than matching column widths.
  let labels=row=>row.filter(c=>c&&/[a-z\p{Script=Han}]/iu.test(c.text)&&!/[0-9]/.test(c.text)).length
  if(labels(first)>=2&&labels(next)>=2)return false
  return a.kind==='grid'&&a.cols>=2
 }
 async function neighbor(sheet,state){
  let ready=analyze(sheet)
  if(ready&&ready.words.length&&!needsOCR(sheet))return ready
  let p=sheet.item,doc=origin(p)
  let pg=await doc.view.getPage(p.n)
  if(activeTable!==state)return
  const v=pg.getViewport({scale:2550/Math.max(...Object.values(dims(p))),rotation:(pg.rotate+p.r)%360})
  let c=document.createElement('canvas')
  c.width=Math.ceil(v.width);c.height=Math.ceil(v.height)
  await pg.render({canvasContext:c.getContext('2d'),viewport:v}).promise
  if(activeTable!==state)return
  const k=1000/v.width,content=await pg.getTextContent(),words=[]
  for(const item of content.items){
   if(!item.str?.trim())continue
   let tr=pdfjs.Util.transform(v.transform,item.transform),h=Math.hypot(tr[2],tr[3])*k
   words.push({text:item.str,x:tr[4]*k,r:tr[4]*k+item.width*v.scale*k,y:tr[5]*k-h*.33,h})
  }
  let grids
  if(!words.length||/^[-—·\s]*(第\s*)?\d{1,5}(\s*页)?[-—·\s]*$/.test(words.map(w=>w.text).join(''))){
   words.length=0
   let rows=doc.recognized?.get(scanKey(p))||await tableOCR(c)
   grids=rows.grids
   for(let w of rows)words.push({text:w.text,x:w.x*1000,r:(w.x+w.w)*1000,y:(w.y+w.h/2)*v.height*k,h:w.h*v.height*k})
  }
  const tables=geo.detect(c,words,await geo.vectorRules(pg,v).catch(()=>null),grids)
  c.width=0
  return {tables,height:v.height*k}
 }
 async function continuations(state){
  let {sheet,t}=state,index=localPage.get(sheet.index)
  let parts=[{t,index,height:1000*sheet.offsetHeight/sheet.offsetWidth}]
  state.parts=parts
  try{
   for(let dir of [1,-1]){
    for(let j=index+dir;j>=0&&j<readingOrder.length&&parts.length<30;j+=dir){
     let prev=dir===1?parts.at(-1):parts[0]
     if(dir===1?prev.t.ys.at(-1)<prev.height*.76:prev.t.ys[0]>prev.height*.24)break
     let el=reader.children[readingOrder[j]]
     if(!el||el.item.d!==sheet.item.d||activeTable!==state)return
     let prior=reader.children[readingOrder[j-dir]]
     if(el.item.n!==prior.item.n+dir)break
     let info=await neighbor(el,state)
     if(!info||activeTable!==state)return
     let match=info.tables.find(b=>dir===1?b.ys[0]<info.height*.24&&matches(prev.t,b):b.ys.at(-1)>info.height*.76&&matches(b,prev.t))
     if(!match)break
     parts[dir===1?'push':'unshift']({t:match,index:j,height:info.height})
     $('tableMore').hidden=false
     $('tableMore').textContent='续表 '+(parts[0].index+1)+'–'+(parts.at(-1).index+1)+' 页…'
     position()
    }
   }
  }catch(err){console.warn('Table continuation unavailable',err)}
 }

 function preview(state,more=false){
  let payload=data(state),parts=state.parts?.slice()||[]
  if(more)payload.rows=transfer.join(parts.map(p=>p.t))
  const stack=[]
  let col=0,row=0
  const adjust=$('tableAdjust')
  const local=payload.rows.some(r=>r.some(c=>!c||c.cs!==1||c.rs!==1))
  adjust.hidden=false
  $('tableJoin').textContent=local?'向右合并':'合并右列'
  $('tableJoinRow').textContent=local?'向下合并':'合并下一行'
  $('tableSplit').textContent=local?'拆开单元格':'在光标处分列'
  function update(){
   $('tableNote').textContent=(more?'第 '+(parts[0].index+1)+'–'+(parts.at(-1).index+1)+' 页 · ':'')+payload.rows.length+' 行 × '+payload.widths.length+' 列 · '+(hasMath?'公式保留原图，文字可编辑':'点击单元格可修正内容')
   $('tableJoin').disabled=!body.contains(document.activeElement)||col>=payload.widths.length-1
   $('tableJoinRow').disabled=!body.contains(document.activeElement)||row>=payload.rows.length-1
   $('tableUndo').disabled=!stack.length
   $('tableSplit').disabled=!body.contains(document.activeElement)
   if(local){
    const c=payload.rows[row][col]
    $('tableSplit').disabled||=!c||c.rs*c.cs===1
    $('tableJoin').disabled||=!c||payload.rows[row][col+c.cs]?.rs!==c.rs
    $('tableJoinRow').disabled||=!c||payload.rows[row+c.rs]?.[col]?.cs!==c.cs
   }
  }
  let body=$('tableResult')
  const hasMath=payload.rows.some(r=>r.some(c=>c?.image))
  adjust.hidden=hasMath
  function render(){
  body.replaceChildren()
  for(let [i,items] of payload.rows.entries()){
   const tr=body.insertRow()
   for(let [j,c] of items.entries()){
    if(!c)continue
    let td=tr.insertCell()
    td.colSpan=c.cs;td.rowSpan=c.rs;td.contentEditable='plaintext-only'
    td.spellcheck=false;td.textContent=c.text
    if(c.image){
     td.contentEditable='false'
     const img=new Image()
     img.src=c.image;img.width=Math.round(c.imageWidth*1.4);img.alt='公式'
     payload.ready?.then(()=>{if(img.isConnected)img.src=c.image})
     img.style.cssText='max-width:100%;height:auto;display:block;margin:auto'
     td.replaceChildren(img)
    }
    td.onfocus=()=>{row=i;col=j;update()}
    td.oninput=()=>c.text=td.innerText
   }
  }
  update()
  }
  adjust.onmousedown=e=>e.preventDefault()
  function save(){stack.push(structuredClone(payload));if(stack.length>10)stack.shift()}
  function combine(a,b){a.text=[a.text,b.text].filter(Boolean).join(' ')}
  function mergeCell(right){
   const a=payload.rows[row][col],r=right?row:row+a.rs,j=right?col+a.cs:col
   const b=payload.rows[r][j]
   combine(a,b)
   if(right)a.cs+=b.cs
   else a.rs+=b.rs
   payload.rows[r][j]=null
   render()
  }
  $('tableJoin').onclick=()=>{
   save()
   if(local)return mergeCell(true)
   for(let items of payload.rows)combine(items[col],items.splice(col+1,1)[0])
   payload.widths[col]+=payload.widths.splice(col+1,1)[0]
   render()
  }
  $('tableJoinRow').onclick=()=>{
   save()
   if(local)return mergeCell(false)
   let next=payload.rows.splice(row+1,1)[0]
   payload.rows[row].forEach((c,j)=>combine(c,next[j]))
   render()
  }
  $('tableSplit').onclick=()=>{
   if(local){
    save()
    const c=payload.rows[row][col]
    for(let i=row;i<row+c.rs;i++)for(let j=col;j<col+c.cs;j++)
     payload.rows[i][j]={rs:1,cs:1,text:i===row&&j===col?c.text:''}
    render();return
   }
   const sel=getSelection(),td=body.rows[row]?.cells[col]
   if(!td||!td.contains(sel.focusNode))return
   let r=document.createRange();r.selectNodeContents(td);r.setEnd(sel.focusNode,sel.focusOffset)
   let offset=r.toString().length
   save()
   for(let [i,items] of payload.rows.entries()){
    let c=items[col],s=i===row?c.text.slice(offset):''
    if(i===row)c.text=c.text.slice(0,offset)
    items.splice(col+1,0,{text:s,rs:1,cs:1})
   }
   payload.widths[col]/=2;payload.widths.splice(col+1,0,payload.widths[col])
   render()
  }
  $('tableUndo').onclick=()=>{payload=stack.pop();col=row=0;render()}
  render()
  $('tableConfirm').onclick=()=>send(payload)
  $('tableRedraw').onclick=()=>{dialog.close();frame(state.sheet)}
  dialog.showModal();body.parentNode.scrollTop=0;body.parentNode.scrollLeft=0
  $('tableConfirm').focus({preventScroll:true})
 }
 async function prepare(txt,pg,viewport){
  try{
   let rules=await geo.vectorRules(pg,viewport)
   if(txt.isConnected&&rules?.hs.length){txt.tableRules=rules;cache.delete(txt)}
  }catch{} // Bitmap geometry remains available.
 }
 return {menu,clear,copy,analyze,select,preview,frame,nodes,prepare,tableOCR,selection:()=>activeTable}
})()
