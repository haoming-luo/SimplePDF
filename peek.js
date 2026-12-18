const peek=$('peek')
let previewIndex=0,previewTask
async function preview(i){
 if(!pages[i])return
 previewTask?.cancel()
 previewIndex=i
 let p=pages[i],d=origin(p),{w,h}=dims(p),s=Math.min((innerHeight*.92-86)/h,(innerWidth*.93-36)/w)
 let tile=document.createElement('div');tile.className='thumb'
 tile.style.width=w*s+'px';tile.style.height=h*s+'px'
 tile.append(board.children[i].querySelector('.thumb').cloneNode(true))
 tile.firstChild.style.width=tile.firstChild.style.height='100%'
 peek.querySelector('section').replaceChildren(tile)
 peek.querySelector('strong').textContent=d.name+' · '+p.n
 peek.querySelector('small').textContent=(i+1)+' / '+pages.length
 $('peekPrev').disabled=i===0;$('peekNext').disabled=i===pages.length-1
 if(!peek.open)peek.showModal()
 try{
 let page=await d.view.getPage(p.n)
 if(!tile.isConnected||!peek.open)return
 if(!d.source.sizes[p.n]){d.source.sizes[p.n]=pageSize(page);updatePageGeometry(d,p.n)}
 ;({w,h}=dims(p));s=Math.min((innerHeight*.92-86)/h,(innerWidth*.93-36)/w)
 tile.style.width=w*s+'px';tile.style.height=h*s+'px'
 let viewport=page.getViewport({scale:Math.min(s*2,3200/Math.max(w,h)),rotation:page.rotate+p.r})
 let c=document.createElement('canvas');c.width=viewport.width;c.height=viewport.height
 previewTask=page.render({canvasContext:c.getContext('2d'),viewport})
 await previewTask.promise
 tile.replaceChildren(c)
 for(let m of p.marks){let img=new Image();img.src=m.src;position(img,m);tile.append(img)}
 }catch(e){if(e.name!=='RenderingCancelledException')peek.querySelector('strong').textContent='无法加载高清预览'}
}
$('peekPrev').onclick=()=>preview(previewIndex-1)
$('peekNext').onclick=()=>preview(previewIndex+1)
$('peekRead').onclick=()=>{peek.close();at=previewIndex;actions.read();goto(at)}
peek.onclose=()=>{previewTask?.cancel();peek.querySelector('section').replaceChildren()}
peek.onclick=e=>{if(e.target===peek)peek.close()}
window.addEventListener('keydown',e=>{
 if(!grid||!pages.length||drag||e.metaKey||e.ctrlKey||e.target.matches('input,textarea,select')||!$('busy').hidden)return
 if(peek.open){
 if(e.key===' '){e.preventDefault();if(!e.repeat)peek.close()}
 else if(e.key.startsWith('Arrow')){e.preventDefault();preview(previewIndex+(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1))}
 }else if(e.key===' '&&!e.repeat&&!document.querySelector('dialog[open]')&&!e.target.matches('button:focus-visible')){
 e.preventDefault();preview(at)
 }
})

