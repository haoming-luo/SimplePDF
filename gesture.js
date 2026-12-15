actions.relocate=()=>{
 $('targetPage').max=pages.length;$('targetPage').value=at+1
 $('where').selectedIndex=0;$('targetPage').disabled=false
 $('moveList').textContent='已选 '+selected.size+' 页，移动后保留所选页之间的顺序。'
 $('relocate').showModal();$('targetPage').select()
}
$('where').onchange=()=>$('targetPage').disabled=$('where').selectedIndex>1
$('moveNow').onclick=()=>{
 let n=+$('targetPage').value,k=$('where').selectedIndex
 if(k<2&&(!Number.isInteger(n)||n<1||n>pages.length)){return $('targetPage').reportValidity()}
 let pos=k===3?pages.length:k===2?0:k?n:n-1
 let remain=p=>!selected.has(p.id),group=pages.filter(p=>!remain(p)),left=pages.slice(0,pos).filter(remain)
 $('relocate').close()
 commit([...left,...group,...pages.slice(pos).filter(remain)],left.length,docs,selected)
}
let pinch
function startPinch(x,y){
 let el=document.elementFromPoint(x,y)?.closest('.sheet')||reader.children[at]
 if(!el)return
 let box=el.getBoundingClientRect()
 pinch={x,y,i:el.index,u:(x-box.left)/box.width,v:(y-box.top)/box.height,scale,amount:1}
 pinch.visible=[...reader.querySelectorAll('.sheet>canvas')].map(c=>c.parentNode)
 for(let page of pinch.visible){
 let r=page.getBoundingClientRect()
 page.style.transformOrigin=(x-r.left)+'px '+(y-r.top)+'px'
 }
 touchHUD()
}
function changePinch(factor){
 if(!pinch)return
 pinch.amount=manualZoom(pinch.scale*factor)/pinch.scale
 $('scale').textContent=Math.round(pinch.scale*pinch.amount*100)+'%'
 for(let page of pinch.visible)page.style.transform='scale('+pinch.amount+')'
}
function endPinch(){
 if(!pinch)return
 let q=pinch;cancelPinch();q.amount=q.target??q.amount
 if(q.amount===1){updateState();return}
 if(grid||!pages[q.i])return
 zoom=q.scale*q.amount;at=q.i;layout()
 let rect=reader.children[at].getBoundingClientRect()
 reader.scrollBy(rect.left+q.u*rect.width-q.x,rect.top+q.v*rect.height-q.y)
 sync()
}
reader.addEventListener('gesturestart',e=>{e.preventDefault();startPinch(e.clientX,e.clientY)})
reader.addEventListener('gesturechange',e=>{e.preventDefault();changePinch(e.scale)})
reader.addEventListener('gestureend',e=>{e.preventDefault();endPinch()})
let pinchTimer,zoomFrame
function cancelPinch(){
 clearTimeout(pinchTimer);cancelAnimationFrame(zoomFrame);zoomFrame=0
 for(let el of pinch?.visible||[])el.style.transform=''
 pinch=null
}
function easeZoom(){
 zoomFrame=0
 if(!pinch)return
 let gap=pinch.target-pinch.amount
 changePinch(Math.abs(gap)<.001?pinch.target:pinch.amount+gap*.42)
 if(Math.abs(gap)>=.001)zoomFrame=requestAnimationFrame(easeZoom)
}
// The track has a fixed hit area. Always expire emphasis, even if native
// scrollbar tracking consumes mouseup or the pointer leaves the app.
let nearTrack,trackTimer
function clearTrack(){
 clearTimeout(trackTimer)
 nearTrack?.classList.remove('nearBar')
 nearTrack=null
}
window.addEventListener('pointermove',e=>{
 let box=e.target.closest?.('#reader,#rail,#outline,#grid')
 if(!box)return clearTrack()
 let r=box.getBoundingClientRect()
 if(r.right-e.clientX>23&&r.bottom-e.clientY>18)return clearTrack()
 if(nearTrack!==box){clearTrack();nearTrack=box;box.classList.add('nearBar')}
 clearTimeout(trackTimer)
 trackTimer=setTimeout(clearTrack,450)
},true)
for(let type of ['pointerup','mouseup','pointercancel','lostpointercapture'])window.addEventListener(type,clearTrack,true)
window.addEventListener('blur',clearTrack)
document.documentElement.addEventListener('pointerleave',clearTrack)
reader.addEventListener('wheel',e=>{
 tracking=0
 if(!e.ctrlKey&&!e.metaKey)return
 e.preventDefault()
 if(!pinch)startPinch(e.clientX,e.clientY)
 if(!pinch)return
 let pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?reader.clientHeight:1)
 let factor=Math.exp(-clamp(pixels*.0016,-.095,.095))
 pinch.target=manualZoom((pinch.target??pinch.amount)*pinch.scale*factor)/pinch.scale
 if(!zoomFrame)zoomFrame=requestAnimationFrame(easeZoom)
 clearTimeout(pinchTimer);pinchTimer=setTimeout(endPinch,175)
},{passive:false})

