let strokes=[]
function chooseInk(c){
 $('inkColor').value=c
 $('pens').replaceChildren()
 for(let color of new Set(['#182439','#145bdf','#c82932',c])){
 let b=document.createElement('button')
 b.title=color;b.style.background=color;b.classList.toggle('chosen',color===c)
 b.onclick=()=>{chooseInk(color);drawSignature()}
 $('pens').append(b)
 }
}
function drawSignature(){
 pen.clearRect(0,0,ink.width,ink.height)
 if(signatureImage)pen.drawImage(signatureImage,0,0,ink.width,ink.height)
 dirty=!!strokes.length||!!signatureImage
 $('insert').disabled=$('wipe').disabled=!dirty;$('inkUndo').disabled=!strokes.length
 for(let line of strokes){
 let last=line[0],width=8
 pen.fillStyle=pen.strokeStyle=$('inkColor').value
 pen.lineJoin=pen.lineCap='round'
 pen.beginPath();pen.arc(last.x,last.y,3,0,Math.PI*2);pen.fill()
 let point=last
 for(let p of line.slice(1)){
 let mid={x:(p.x+last.x)*.5,y:(p.y+last.y)*.5}
 let speed=Math.hypot(p.x-last.x,p.y-last.y)/Math.max(4,p.t-last.t)
 width=.68*width+.32*clamp(11-speed*.85,4,11)
 pen.lineWidth=width;pen.beginPath();pen.moveTo(point.x,point.y)
 pen.quadraticCurveTo(last.x,last.y,mid.x,mid.y);pen.stroke()
 last=p;point=mid
 }
 pen.beginPath();pen.moveTo(point.x,point.y);pen.lineTo(last.x,last.y);pen.lineWidth=width*.85;pen.stroke()
 }
}
function coord(e){
 let box=ink.getBoundingClientRect()
 return {x:(e.clientX-box.left)*ink.width/box.width,y:(e.clientY-box.top)*ink.height/box.height,t:e.timeStamp}
}
ink.onpointerdown=e=>{if(e.button!==0)return;ink.setPointerCapture(e.pointerId);strokes.push([coord(e)]);stroke=true;drawSignature()}
ink.onpointermove=e=>{if(!stroke)return;strokes.at(-1).push(coord(e));drawSignature()}
ink.onlostpointercapture=()=>stroke=false
$('inkUndo').onclick=()=>{strokes.pop();drawSignature()}
$('pad').onclose=()=>{signatureImage=null;strokes=[];stroke=false;drawSignature()}
let splitter=$('splitter')
splitter.onpointerdown=e=>{
 splitter.setPointerCapture(e.pointerId);splitter.classList.add('resizing')
 splitter.onpointermove=f=>document.body.style.setProperty(showOutline?'--outlineWidth':'--railWidth',clamp(f.clientX,158,Math.min(390,innerWidth*.36))+'px')
 splitter.onlostpointercapture=()=>{splitter.classList.remove('resizing');splitter.onpointermove=null;layout(true);reveal(rail,rail.children[at])}
}
