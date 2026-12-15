let pendingMatch=null,hudTimer,paintTimer,queue=[],workers=0,tracking=0,revision=0,queryId=0,results=[],hit=0
const thumbs=new Map()
function touchHUD(){
 clearTimeout(hudTimer);$('hud').classList.remove('idle')
 hudTimer=setTimeout(()=>$('hud').classList.add('idle'),1900)
}
function showView(){
 document.body.classList.remove('focus')
 btn('read').classList.toggle('on',!grid);btn('grid').classList.toggle('on',grid)
 btn('side').disabled=grid;btn('find').disabled=grid
 $('reading').hidden=reader.hidden=$('hud').hidden=grid
 $('arrange').hidden=board.hidden=$('gridFoot').hidden=!grid
 document.querySelector('aside').hidden=grid||!side
 cancelPaint();queue=[];revision++;watch.disconnect();tiles.disconnect()
 board.replaceChildren();rail.replaceChildren()
 if(grid){reader.replaceChildren();populate(board);goto(at,true)}
 else{if(side)populate(rail);layout();goto(at,true)}
 updateOutline()
 sync()
}
actions.grid=()=>{if(grid)return;selected.clear();deselect();grid=true;setTool('');actions.closeSearch();showView()}
actions.read=()=>{if(!grid)return;selected=new Set([current().id]);grid=false;showView()}
function keepSpot(change){
 let page=reader.children[at]
 if(!page)return change()
 let frac=(reader.scrollTop+reader.clientHeight*.4-page.offsetTop)/page.offsetHeight
 let u=(reader.scrollLeft+reader.clientWidth/2-page.offsetLeft)/page.offsetWidth
 change()
 let el=reader.children[at]
 if(!el)return
 tracking=performance.now()+140
 reader.scrollTop=el.offsetTop+frac*el.offsetHeight-reader.clientHeight*.4
 reader.scrollLeft=zoom==='width'||zoom==='fit'?0:el.offsetLeft+u*el.offsetWidth-reader.clientWidth/2
}
actions.side=()=>{if(!grid)keepSpot(()=>{side=!side;showView()})}
actions.focus=()=>keepSpot(()=>{document.body.classList.toggle('focus');actions.closeSearch();layout()})
function updateState(){
 $('total').textContent='/ '+pages.length
 if(document.activeElement!==$('page'))$('page').value=at+1
 $('scale').textContent=Math.round(scale*100)+'%'
 btn('prev').disabled=!at;btn('next').disabled=at===pages.length-1
}
function sync(){
 syncTabs()
 btn('all').textContent=selected.size===pages.length?'取消全选':'全选'
 for(let key of ['retain','copy','relocate'])btn(key).disabled=!selected.size||(key==='retain'&&selected.size===pages.length)
 for(let b of all('[data-do=rotate]'))b.disabled=!selected.size
 for(let el of (grid?board:rail).children){el.tabIndex=el.index===at?0:-1;el.classList.toggle('sel',selected.has(el.item.id));el.setAttribute('aria-pressed',String(selected.has(el.item.id)))}
 $('status').textContent=pages.length+' 页 · 已选 '+selected.size+' 页'
 btn('remove').disabled=!selected.size||selected.size===pages.length
 updateState()
}
function reveal(box,el){
 if(!el||box.hidden)return
 let a=box.getBoundingClientRect(),b=el.getBoundingClientRect()
 if(b.top<a.top||b.bottom>a.bottom)box.scrollTop+=b.top-a.top-(a.height-b.height)/2
}
function goto(i,keep=false){
 at=clamp(i,0,pages.length-1)
 if(!keep){deselect();selected=new Set([current().id]);anchor=at}
 if(grid)reveal(board,board.children[at])
 else{
 tracking=performance.now()+120
 if((zoom==='width'||zoom==='fit')&&Math.abs(dims(current()).w*scale-reader.children[at].offsetWidth)<1){
 let {w,h}=dims(current()),target=(reader.clientWidth-46)/w
 if(zoom==='fit')target=Math.min(target,(reader.clientHeight-55)/h)
 if(Math.abs(target-scale)>.006)layout()
 }
 reader.scrollTop=reader.children[at].offsetTop-20
 reveal(rail,rail.children[at]);touchHUD()
 }
 sync()
}
actions.next=()=>goto(at+1);actions.prev=()=>goto(at-1)
$('page').onfocus=e=>e.target.select()
$('page').onchange=e=>{let n=+e.target.value;if(Number.isInteger(n)&&n>0)goto(n-1);e.target.value=at+1}
$('page').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
function layout(preserve=false){
 if(grid||!pages.length)return
 let old=reader.children[at],frac=preserve&&old?(reader.scrollTop-old.offsetTop)/old.offsetHeight:0
 cancelPaint();watch.disconnect();reader.replaceChildren()
 let {w,h}=dims(current()),fitWidth=(reader.clientWidth-46)/w
 scale=zoom==='auto'?Math.min(fitWidth,1.26):zoom==='width'?fitWidth:zoom==='fit'?Math.min(fitWidth,(reader.clientHeight-55)/h):zoom
 scale=clamp(scale,.04,6)
 let frag=document.createDocumentFragment()
 for(let [i,p] of pages.entries()){
 let dim=dims(p),el=document.createElement('div')
 el.item=p;el.index=i;el.className='sheet'
 el.style.marginInline=zoom==='width'||zoom==='fit'?'auto':''
 el.style.width=dim.w*scale+'px';el.style.height=dim.h*scale+'px'
 el.oncontextmenu=e=>paperMenu(e,el);el.onpointerdown=e=>sheetPointer(e,el);frag.append(el)
 }
 reader.append(frag);for(let el of reader.children)watch.observe(el)
 tracking=performance.now()+120
 let el=reader.children[at]
 reader.scrollTop=el.offsetTop+frac*el.offsetHeight-(!preserve?20:0)
 reader.scrollLeft=zoom==='width'||zoom==='fit'?0:(reader.scrollWidth-reader.clientWidth)/2
 touchHUD();updateState()
}
function setZoom(z){keepSpot(()=>{zoom=z;layout()})}
actions.width=()=>setZoom('width');actions.in=()=>setZoom(scale*1.2);actions.out=()=>setZoom(scale/1.2);actions.zoom=()=>setZoom(zoom==='width'?'fit':'width');actions.fit=()=>{zoom='fit';layout();goto(at,true)}
window.onresize=()=>{clearTimeout(paintTimer);paintTimer=setTimeout(()=>layout(true),110)}

reader.onmousemove=e=>{if(e.clientY>innerHeight-94)touchHUD()}
reader.onscroll=()=>{
 touchHUD()
 if(grid||!pages.length||performance.now()<tracking)return
 let t=reader.scrollTop+reader.clientHeight*.35,i=at
 while(i<pages.length-1&&reader.children[i+1].offsetTop<t)i++
 while(i>0&&reader.children[i].offsetTop>t)i--
 if(reader.scrollTop>10&&reader.scrollHeight-reader.clientHeight-reader.scrollTop<3)i=pages.length-1
 if(i!==at){deselect();at=i;anchor=i;selected=new Set([current().id]);sync();reveal(rail,rail.children[i])}
}
function populate(box){
 let frag=document.createDocumentFragment()
 for(let [i,p] of pages.entries()){
 let el=document.createElement('div'),{w,h}=dims(p)
 el.item=p;el.index=i;el.className='tile'
 el.tabIndex=i===at?0:-1;el.setAttribute('role','button')
 el.setAttribute('aria-label','第 '+(i+1)+' 页，'+origin(p).name+' 原第 '+p.n+' 页')
 el.title=origin(p).name+' · 第 '+p.n+' 页'
 el.innerHTML='<div class="frame"><div class="thumb"></div></div><div class="cap">'+(i+1)+(docs.length>1?'<span>'+badge(p)+'</span>':'')+(p.marks.length?' ✎':'')+'</div>'
 let thumb=el.querySelector('.thumb');thumb.style.aspectRatio=w+'/'+h
 if(w/h<.78)thumb.style.height='100%';else thumb.style.width='100%'
 el.onpointerdown=e=>beginDrag(e,el,box)
 el.ondblclick=()=>{at=i;actions.read();goto(i)}
 el.oncontextmenu=e=>menuAt(e,el)
 frag.append(el)
 }
 box.append(frag);for(let el of box.children)tiles.observe(el)
}
function paintThumb(el,src){
 let a=el.querySelector('.thumb'),img=new Image();img.src=src;img.draggable=false;a.replaceChildren(img)
 for(let m of el.item.marks){let b=new Image();b.src=m.src;position(b,m);a.append(b)}
}
const painting=new Set()
function cancelPaint(){
 for(let el of painting)if(!el.classList.contains('tile'))el.job?.cancel()
}
function enqueue(el,small){
 el.visible=true
 if(el.loading||el.done)return
 if(!small)queue.unshift([el,small]);else queue.push([el,small])
 pump()
}
function pump(){
 while(workers<2&&queue.length){
 let [el,small]=queue.shift()
 if(!el.isConnected||el.loading||!el.visible||el.done)continue
 workers++;el.loading=true;painting.add(el)
 paintPage(el,small).catch(e=>{if(el.isConnected&&e.name!=='RenderingCancelledException'){console.error(e);el.title='此页预览失败';if(!small)warn('第 '+(el.index+1)+' 页预览失败')}}).finally(()=>{workers--;painting.delete(el);el.job=null;el.loading=false;if(el.visible&&el.isConnected&&el.retry&&!el.done){el.retry=false;enqueue(el,small)}pump()})
 }
}
const tiles=new IntersectionObserver(entries=>{for(let e of entries){if(e.isIntersecting)enqueue(e.target,true);else e.target.visible=false}},{rootMargin:'260px'})
const watch=new IntersectionObserver(entries=>{
 for(let e of entries){
 let el=e.target
 if(e.isIntersecting)enqueue(el,false)
 else{el.visible=false;if(el.job){el.retry=true;el.job.cancel()}if(el.done){el.replaceChildren();el.done=false}}
 }
},{root:reader,rootMargin:'420px'})
async function paintPage(el,small){
 let p=el.item,key=[origin(p).key,p.n,p.r,small?'s':'b'].join('-'),doc=origin(p)
 if(small&&thumbs.has(key)){paintThumb(el,thumbs.get(key));el.done=true;return}
 let pg=await doc.view.getPage(p.n)
 if(!el.isConnected||!el.visible){el.retry=true;return}
 let {w,h}=dims(p),s=small?620/Math.max(w,h):Math.min(scale*Math.max(2.2,devicePixelRatio*1.35),5200/Math.max(w,h),Math.sqrt(16000000/(w*h)))
 let rotation=(pg.rotate+p.r+360)%360,v=pg.getViewport({scale:s,rotation}),c=document.createElement('canvas')
 c.width=Math.ceil(v.width);c.height=Math.ceil(v.height)
 el.job=pg.render({canvasContext:c.getContext('2d'),viewport:v,intent:'display'});await el.job.promise;el.job=null
 if(!el.isConnected||!el.visible){el.retry=true;return}
 if(small){
 let blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.96));if(!blob||!el.isConnected)return;let url=URL.createObjectURL(blob);thumbs.set(key,url);if(thumbs.size>200){let first=thumbs.keys().next().value;URL.revokeObjectURL(thumbs.get(first));thumbs.delete(first)}
 paintThumb(el,url);c.width=0
 }else{
 el.prepend(c);paintMarks(el)
 let txt=document.createElement('div');txt.className='txt'
 let v2=pg.getViewport({scale,rotation})
 txt.style.setProperty('--total-scale-factor',scale)
 el.insertBefore(txt,c.nextSibling)
 try{
 let layer=new pdfjs.TextLayer({textContentSource:await pg.getTextContent(),container:txt,viewport:v2})
 await layer.render();highlightText(el);if(pendingMatch===el){pendingMatch=null;reveal(reader,el.querySelector(".match"))}await links(el,pg,v2)
 }catch(e){console.warn(e)}
 }
 el.done=true
 if(!el.visible&&!small){el.replaceChildren();el.done=false}
 if(!small||grid)pg.cleanup()
}
function clearSearch(){pendingMatch=null;queryId++;results=[];hit=0;$('hits').textContent='';all('.match').forEach(n=>n.classList.remove('match','found'))}
actions.closeSearch=()=>{clearSearch();$('search').hidden=true}
actions.find=()=>{if(grid)actions.read();$('search').hidden=false;$('query').focus();$('query').select();findText()}
function highlightText(el){
 let q=$('query').value.toLowerCase().trim()
 if(!q||$('search').hidden)return
 for(let n of el.querySelectorAll('.txt span'))if(n.textContent.toLowerCase().includes(q))n.classList.add('match')
}
async function findText(){
 clearSearch();let id=queryId,q=$('query').value.toLowerCase().trim()
 if(!q)return
 $('hits').textContent='查找中'
 for(let i=0;i<pages.length;i++){
 let p=pages[i],d=origin(p)
 if(!d.txt.has(p.n)){
 let page=await d.view.getPage(p.n),content=await page.getTextContent()
 d.txt.set(p.n,content.items.map(t=>t.str||'').join('').toLowerCase())
 }
 if(id!==queryId)return
 if(d.txt.get(p.n).includes(q))results.push(i)
 }
 for(let el of reader.children)highlightText(el)
 if(results.length)seek(0);else $('hits').textContent='无匹配文字'
}
function seek(delta){
 if(!results.length)return
 hit=(hit+delta+results.length)%results.length;goto(results[hit]);$('hits').textContent=(hit+1)+' / '+results.length+' 页'
 let n=reader.children[at].querySelector('.match');pendingMatch=n?null:reader.children[at];if(n)reveal(reader,n)
}
actions.prevHit=()=>seek(-1);actions.nextHit=()=>seek(1)
$('query').oninput=findText;$('query').onkeydown=e=>{if(e.key==='Enter')seek(e.shiftKey?-1:1)}
$('density').oninput=e=>board.style.setProperty('--cell',e.target.value+'px')
