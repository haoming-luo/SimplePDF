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
 reader.style.transformOrigin=(x-reader.getBoundingClientRect().left)+'px '+(y-reader.getBoundingClientRect().top)+'px'
}
function changePinch(factor){
 if(!pinch)return
 pinch.amount=clamp(pinch.scale*factor,.1,5)/pinch.scale
 reader.style.transform='scale('+pinch.amount+')'
}
function endPinch(){
 if(!pinch)return
 let q=pinch;pinch=null;reader.style.transform=''
 if(grid||!pages[q.i])return
 zoom=q.scale*q.amount;at=q.i;layout()
 let rect=reader.children[at].getBoundingClientRect()
 reader.scrollBy(rect.left+q.u*rect.width-q.x,rect.top+q.v*rect.height-q.y)
 sync()
}
reader.addEventListener('gesturestart',e=>{e.preventDefault();startPinch(e.clientX,e.clientY)})
reader.addEventListener('gesturechange',e=>{e.preventDefault();changePinch(e.scale)})
reader.addEventListener('gestureend',e=>{e.preventDefault();endPinch()})
let pinchTimer
reader.addEventListener('wheel',e=>{
 tracking=0
 if(!e.ctrlKey&&!e.metaKey)return
 e.preventDefault()
 if(!pinch)startPinch(e.clientX,e.clientY)
 if(!pinch)return
 changePinch(pinch.amount*Math.exp(-e.deltaY*.008))
 clearTimeout(pinchTimer);pinchTimer=setTimeout(endPinch,140)
},{passive:false})

