// LiveTable: page coordinates scaled to a common width of 1000. No PDF mutation.
const tableGeometry=(()=>{
 const mid=a=>median(a)||0
 function group(items,key,epsilon){
  const groups=[]
  for(const item of [...items].sort((a,b)=>key(a)-key(b))){
   let g=groups.at(-1)
   if(!g||key(item)-key(g[0])>epsilon)groups.push([item])
   else g.push(item)
  }
  return groups
 }
 function linesOf(words){
  const h=mid(words.map(w=>w.h))||14
  return group(words,w=>w.y,h*.55).map(row=>{
   row.sort((a,b)=>a.x-b.x)
   return {row,y:mid(row.map(w=>w.y)),h:mid(row.map(w=>w.h))}
  })
 }
 function textOf(words){
  const lines=linesOf(words).map(({row,y,h})=>{
   let text='',edge=-Infinity,last
   for(let w of row){
    if(text&&(w.x-edge>h*.14||w.node&&last?.node===w.node&&w.start>last.end))text+=' '
    text+=w.text;edge=w.r;last=w
   }
   return {text,top:y-h/2,left:row[0].x,right:row.at(-1).r,height:h}
  })
  return paragraphText(lines)
 }
 // Project long dark runs on both axes. Collapse thick/double strokes.
 function rules(canvas){
  const c=document.createElement('canvas'),s=Math.min(1,1700/Math.max(canvas.width,canvas.height))
  c.width=Math.round(canvas.width*s);c.height=Math.round(canvas.height*s)
  if(!c.width||!c.height)return {hs:[],vs:[]}
  const ctx=c.getContext('2d'),W=c.width,H=c.height,k=1000/W
  ctx.drawImage(canvas,0,0,W,H)
  const data=ctx.getImageData(0,0,W,H).data,mask=new Uint8Array(W*H)
  for(let i=0;i<mask.length;i++)mask[i]=data[i*4]+data[i*4+1]+data[i*4+2]<710&&data[i*4+3]>100
  c.width=0
  function axis(horizontal){
   let list=[],n=horizontal?W:H,m=horizontal?H:W,step=horizontal?1:W
   for(let j=0;j<m;j++){
    let a=0,end=-1,count=0,off=horizontal?j*W:j
    for(let i=0;i<=n;i++){
     if(i<n&&mask[off+i*step]){
      if(!count)a=i
      end=i;count++;continue
     }
     if(!count||i<n&&i-end<=2)continue
     if(end-a>=(horizontal?23:20)/k&&count>.86*(end-a))list.push({p:(j+.5)*k,a:a*k,b:(end+1)*k})
     count=0
    }
   }
   const out=[]
   for(const g of group(list,l=>l.p,3.2)){
    const p=mid(g.map(l=>l.p))
    for(const l of g.sort((a,b)=>a.a-b.a)){
     let last=out.at(-1)
     if(last&&last.p===p&&l.a<=last.b+4)last.b=Math.max(last.b,l.b)
     else out.push({...l,p})
    }
   }
   return out.slice(0,1200)
  }
  return {hs:axis(true),vs:axis(false)}
 }
 const inside=(t,x,y)=>x>=t.xs[0]&&x<=t.xs.at(-1)&&y>=t.ys[0]&&y<=t.ys.at(-1)
 function index(edges,x){return edges.findIndex((v,i)=>i>0&&x<=v)-1}
 function fill(t,words){
  let rows=t.ys.length-1,cols=t.xs.length-1
  if(rows<1||cols<1||rows*cols>12000)return
  const cells=[],map=Array.from({length:rows},()=>[])
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   if(map[r][c])continue
   let x=c+1,y=r+1
   while(x<cols&&!map[r][x]&&t.joinX?.(r,x))x++
   while(y<rows&&Array.from({length:x-c},(_,i)=>c+i).every(i=>!map[y][i]&&t.joinY?.(y,i)&&(i===c||t.joinX?.(y,i))))y++
   let cell={r,c,rs:y-r,cs:x-c,words:[]}
   for(let j=r;j<y;j++)for(let i=c;i<x;i++)map[j][i]=cell
   cells.push(cell)
  }
  for(let w of words){
   let x=(w.x+w.r)/2
   if(!inside(t,x,w.y))continue
   let row=map[index(t.ys,w.y)],cell=row[index(t.xs,x)]
   if(!cell)continue
   cell.words.push(w)
  }
  for(let c of cells)c.text=textOf(c.words)
  return {xs:t.xs,ys:t.ys,kind:t.kind,cells,map,rows,cols,openStart:t.openStart,openEnd:t.openEnd}
 }
 function ruled({hs,vs},words){
  const tables=[],seen=new Set()
  for(let seed of hs){
   if(seen.has(seed))continue
   const stack=[seed],h=[],v=[]
   seen.add(seed)
   while(stack.length){
    const l=stack.pop(),horizontal=l.horizontal!==false
    ;(horizontal?h:v).push(l)
    for(let other of horizontal?vs:hs){
     if(seen.has(other)||other.p<l.a-4||other.p>l.b+4||l.p<other.a-4||l.p>other.b+4)continue
     seen.add(other);stack.push({...other,horizontal:!horizontal})
    }
   }
   if(v.length<3||!h.length)continue
   const positions=a=>group(a,l=>l.p,4).map(g=>mid(g.map(l=>l.p)))
   let xs=positions(v),ys=positions(h)
   let top=mid(v.map(l=>l.a)),bottom=mid(v.map(l=>l.b))
   let openStart=top<ys[0]-12,openEnd=bottom>ys.at(-1)+12
   if(openStart)ys.unshift(top)
   if(openEnd)ys.push(bottom)
   if(xs.length<3||ys.length<2||xs.at(-1)-xs[0]<65||xs.length*ys.length>14000)continue
   const cut=(ls,p,a,b)=>ls.some(l=>Math.abs(l.p-p)<4.5&&l.a<=a+(b-a)*.3&&l.b>=b-(b-a)*.3)
   const t=fill({xs,ys,kind:'grid',openStart,openEnd,
    joinX:(r,c)=>!cut(v,xs[c],ys[r],ys[r+1]),
    joinY:(r,c)=>!cut(h,ys[r],xs[c],xs[c+1])},words)
   if(t&&t.cells.length>=2)tables.push(t)
  }
  return tables
 }

 function chunks(line,spacing){
  let groups=[]
  for(let w of line.row){
   if(!groups.length||w.x-groups.at(-1).r>line.h*spacing)groups.push({x:w.x,r:w.r})
   else groups.at(-1).r=Math.max(w.r,groups.at(-1).r)
  }
  return groups
 }
 function free(lines,box,manual=false){
  if(!lines.length||lines.length>900)return
  const h=mid(lines.map(l=>l.h)),words=lines.flatMap(l=>l.row)
  const left=box?.x??Math.max(0,Math.min(...words.map(w=>w.x))-h*.55)
  const right=box?.r??Math.min(1000,Math.max(...words.map(w=>w.r))+h*.55)
  let gaps=[]
  for(let line of lines){
   let parts=chunks(line,manual ? .55 : .88)
   for(let i=1;i<parts.length;i++)gaps.push([parts[i-1].r,parts[i].x])
  }
  const xs=[left]
  let run=[]
  function finish(){
   if(!run.length)return
   const peak=Math.max(...run.map(v=>v.score)),best=run.filter(v=>v.score===peak)
   const x=best[Math.floor(best.length/2)].x
   if(x-xs.at(-1)>h*.9&&right-x>h*.9)xs.push(x)
   run=[]
  }
  const counts=new Int32Array(1002)
  for(let [a,b] of gaps){
   const lo=Math.max(0,Math.floor(a+h*.15)+1),hi=Math.min(1001,Math.ceil(b-h*.15))
   if(hi>lo){counts[lo]++;counts[hi]--}
  }
  let score=0
  for(let x=0;x<right;x++){
   score+=counts[x]
   if(x<left)continue
   if(score>=(manual?1:Math.max(2,Math.ceil(lines.length*.48))))run.push({x,score})
   else finish()
  }
  finish();xs.push(right)
  if(!manual&&(xs.length<3||lines.length<2))return
  let ys=[box?.y??Math.max(0,lines[0].y-h*.78)]
  for(let i=1;i<lines.length;i++)ys.push((lines[i-1].y+lines[i].y)/2)
  ys.push(box?.b??lines.at(-1).y+h*.78)
  const crossed=new Set()
  for(let [r,line] of lines.entries()){
   for(let p of chunks(line,.45))for(let c=1;c<xs.length-1;c++){
    if(p.x<xs[c]&&p.r>xs[c])crossed.add(r+':'+c)
   }
  }
  return fill({xs,ys,kind:manual?'frame':'aligned',joinX:(r,c)=>crossed.has(r+':'+c)},words)
 }
 // PDF.js v5 exposes path bounding boxes even after conversion to Path2D.
 // Use them for hairlines that disappear when zoomed out.
 async function vectorRules(pg,viewport){
  const {fnArray, argsArray}=await pg.getOperatorList()
  const {OPS,Util}=pdfjs,stack=[],hs=[],vs=[],k=1000/viewport.width
  let matrix=viewport.transform
  for(let i=0;i<fnArray.length;i++){
   let op=fnArray[i],args=argsArray[i]
   if(op===OPS.save||op===OPS.paintFormXObjectBegin){
    stack.push(matrix)
    if(op===OPS.paintFormXObjectBegin&&args[0])matrix=Util.transform(matrix,args[0])
   }else if(op===OPS.restore||op===OPS.paintFormXObjectEnd)matrix=stack.pop()||viewport.transform
   else if(op===OPS.transform)matrix=Util.transform(matrix,args)
   else if(op===OPS.constructPath&&args[2]&&args[0]!==OPS.endPath){
    let [x,y,X,Y]=args[2]
    let endpoints=[x,y,X,Y]
    Util.applyTransform(endpoints,matrix);Util.applyTransform(endpoints,matrix,2)
    let [u,v,U,V]=endpoints
    if(Math.abs(u-U)*k<3.2&&Math.abs(v-V)*k>12)vs.push({p:(u+U)*k/2,a:Math.min(v,V)*k,b:Math.max(v,V)*k})
    if(Math.abs(v-V)*k<3.2&&Math.abs(u-U)*k>15)hs.push({p:(v+V)*k/2,a:Math.min(u,U)*k,b:Math.max(u,U)*k})
    if(vs.length+hs.length>3000)return
   }
  }
  return {hs,vs}
 }
 function detect(canvas,words,extra){
  let edges=rules(canvas)
  if(extra){
   for(let key of ['hs','vs']){
    let lines=[...edges[key],...extra[key]].filter(l=>l.p>=0&&l.a>=-4)
    let compact=[]
    for(let groupLines of group(lines,l=>l.p,3)){
     let p=mid(groupLines.map(l=>l.p))
     for(let l of groupLines.sort((a,b)=>a.a-b.a)){
      let last=compact.at(-1)
      if(last&&last.p===p&&last.b+4>=l.a)last.b=Math.max(last.b,l.b)
      else compact.push({...l,p})
     }
    }
    edges[key]=compact
   }
  }
  let tables=ruled(edges,words)
  if(!words.length)return tables
  const available=()=>words.filter(w=>!tables.some(t=>inside(t,(w.x+w.r)/2,w.y)))
  // Scientific three-line tables: match parallel horizontal rules.
  let hs=edges.hs.filter(l=>l.b-l.a>100&&!tables.some(t=>inside(t,(l.a+l.b)/2,l.p)))
  for(let i=0;i<hs.length-2;i++){
   let a=hs[i],similar=hs.slice(i+1).filter(b=>Math.abs(b.a-a.a)<6&&Math.abs(b.b-a.b)<6)
   if(similar.length<2||similar[0].p-a.p>100)continue
   let b=similar[1]
   if(tables.some(t=>inside(t,(a.a+a.b)/2,a.p)))continue
   let lines=linesOf(available().filter(w=>w.y>a.p&&w.y<b.p&&w.x>=a.a-2&&w.r<=a.b+2))
   let t=free(lines,{x:a.a,r:a.b,y:a.p,b:b.p})
   if(t)tables.push(t)
  }
  let rows=[]
  function flush(){
   if(rows.length>=3){
    let t=free(rows)
    if(t&&(t.cols>=3||t.cells.filter(c=>/\d/.test(c.text)).length>=2))tables.push(t)
   }
   rows=[]
  }
  for(let line of linesOf(available())){
   if(chunks(line,1.05).length<2){flush();continue}
   if(rows.length&&line.y-rows.at(-1).y>3.4*line.h)flush()
   rows.push(line)
  }
  flush()
  return tables.sort((a,b)=>a.ys[0]-b.ys[0])
 }
 function frame(words,box){
  return free(linesOf(words.filter(w=>w.y>=box.y&&w.y<=box.b&&(w.x+w.r)/2>=box.x&&(w.x+w.r)/2<=box.r)),box,true)
 }
 return {detect,frame,fill,inside,index,textOf,vectorRules}
})()
