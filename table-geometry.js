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
  return {xs:t.xs,ys:t.ys,kind:t.kind,cells,map,rows,cols,openStart:t.openStart,openEnd:t.openEnd,slopes:t.slopes,carry:t.carry}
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
    carry:xs.slice(1).map((x,c)=>!cut(h,ys[0],xs[c],x)),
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
 // On scans, follow long rules at their own angle. A page frame may
 // run beside several unrelated tables: evaluate dividers one row at a time.
 // Broken rules in scanned forms: vote along each slope, then check
 // divider coverage locally, including short segments in merged headers.
 function formGrids(m,W,H,k){
  const candidates=[]
  for(let j=-8;j<=8;j++){
   const s=j*.003,off=Int32Array.from({length:W},(_,x)=>x+W*Math.round((x-W/2)*s))
   for(let y=16;y<H-16;y++){
    let score=0
    for(let x=0;x<W;x++)score+=m[y*W+off[x]]
    if(score>W*.30){
     let count=0
     for(let x=0;x<W;x+=24){
      let n=0
      for(let a=x;a<x+24;a++)n+=m[y*W+off[a]]
      if(n>20)count++
     }
     if(count>=9)candidates.push({y,s,score:score+count*20})
    }
   }
  }
  const lines=[]
  for(let l of candidates.sort((a,b)=>b.score-a.score)){
   if(!lines.some(a=>Math.abs(l.y-a.y)<12))lines.push(l)
  }
  if(lines.length<2||lines.length>120)return []
  lines.sort((a,b)=>a.y-b.y)
  const s=mid(lines.map(l=>l.s))
  const bars=[]
  for(let i=1;i<lines.length;i++){
   const p=lines[i-1],q=lines[i],h=q.y-p.y,peaks=[]
   for(let x=30;x<W-30;x++){
    let n=0,solid=0
    const a=p.y+Math.round((x-W/2)*p.s)+2,b=q.y+Math.round((x-W/2)*q.s)-2
    for(let y=a;y<b;y++){
     let pos=y*W+x-Math.round((y-H/2)*s)
     if(m[pos])solid++
     if(m[pos]||m[pos-1]||m[pos+1])n++
    }
    if(n>.45*(b-a)&&solid>.18*(b-a))peaks.push({x,n:n/(b-a),solid:solid/(b-a)})
   }
   bars.push(group(peaks,p=>p.x,7).map(g=>g.sort((a,b)=>b.solid-a.solid)[0]))
  }
  const groups=[]
  for(let [i,row] of bars.entries()){
   const height=lines[i+1].y-lines[i].y
   if(height<18)continue
   const xs=row.filter(p=>height<55?p.n>.90&&p.solid>.55:p.n>.72&&p.solid>.4).map(p=>p.x)
   // A printed page frame often runs parallel to both sides of the table.
   if(xs.length>3&&xs[1]-xs[0]<20)xs.shift()
   if(xs.length>3&&xs.at(-1)-xs.at(-2)<20)xs.pop()
   for(const end of [0,xs.length-1]){
    const neighbor=xs[end===0?1:end-1]
    if(Math.abs(neighbor-xs[end])>55)continue
    const outside=bars[i-1]?.some(p=>Math.abs(p.x-xs[end])<5)||bars[i+1]?.some(p=>Math.abs(p.x-xs[end])<5)
    if(outside&&bars.some(a=>a.length<=2&&a.some(p=>Math.abs(p.x-xs[end])<5))&&xs.length>3){
     if(end===0)xs.shift()
     else xs.pop()
    }
   }
   if(xs.length<3||xs.at(-1)-xs[0]<W*.35)continue
   let g=groups.at(-1)
   if(!g||g.end!==i||Math.abs(g.left-xs[0])>10||Math.abs(g.right-xs.at(-1))>10){
    g={start:i,left:xs[0],right:xs.at(-1),rows:[]};groups.push(g)
   }
   g.end=i+1;g.rows.push(xs)
  }
  const result=[]
  for(let g of groups){
   if(g.rows.length===1&&lines[g.end].y-lines[g.start].y<90)continue
   const ls=lines.slice(g.start,g.end+1),cy=(ls[0].y+ls.at(-1).y)/2
   const xs=group(g.rows.flat(),x=>x,7).filter(a=>a.length>=Math.min(2,g.rows.length)).map(a=>mid(a))
   if(xs.length<4||xs.some((x,i)=>i&&x-xs[i-1]<18))continue
   function horizontal(r,c){
    const l=ls[r],a=Math.round(xs[c]+4-(l.y-H/2)*s),b=Math.round(xs[c+1]-4-(l.y-H/2)*s)
    let n=0
    for(let x=a;x<b;x++){
     const pos=x+W*(l.y+Math.round((x-W/2)*l.s))
     if(m[pos]||m[pos-W]||m[pos+W]||m[pos-2*W]||m[pos+2*W])n++
    }
    return n/(b-a)
   }
   const widths=ls.map((_,r)=>xs.slice(1).map((_,c)=>horizontal(r,c)))
   if(widths.some(row=>row.filter(x=>x>.6).length<row.length*.35))continue
   result.push({kind:'grid',xs:xs.map(x=>(x-(cy-H/2)*s)*k),ys:ls.map(l=>l.y*k),
    slopes:ls.slice(1).map(l=>l.s),
    joinX:(r,c)=>!g.rows[r].some(x=>Math.abs(xs[c]-x)<6),
    joinY:(r,c)=>widths[r][c]<(c===0 ? .67 : .38),
    carry:widths[0].map(x=>x<.38)})
  }
  return result
 }
 function scanGrids(canvas){
  const W=1200,H=Math.round(W*canvas.height/canvas.width),k=1000/W
  if(!H||H>4000)return []
  const c=document.createElement('canvas')
  c.width=W;c.height=H
  const ctx=c.getContext('2d')
  ctx.drawImage(canvas,0,0,W,H)
  const px=ctx.getImageData(0,0,W,H).data,m=new Uint8Array(W*H)
  for(let i=0;i<m.length;i++)m[i]=px[4*i]+px[4*i+1]+px[4*i+2]<640&&px[4*i+3]>100
  c.width=0
  const hits=[]
  const forms=formGrids(m,W,H,k)
  for(let j=-10;j<=10;j++){
   const slope=j*.003,shift=Int32Array.from({length:W},(_,x)=>Math.round((x-W/2)*slope)*W+x)
   for(let y=0;y<H;y++){
    let a=0,n=0,b=0,solid=0
    for(let x=0;x<=W;x++){
     const i=y*W+shift[x]
     if(x<W&&(m[i]||m[i-W]||m[i+W])){
      if(!n)a=x
      n++;solid+=m[i]||0;b=x
     }else if(n&&(x-b>4||x===W)){
      if(n>W*.23&&n>.94*(b-a)&&solid>n*.34)hits.push({a,b,y,slope,score:n+solid})
      n=solid=0
     }
    }
   }
  }
  const lines=[]
  for(const l of hits.sort((a,b)=>b.score-a.score)){
   if(!lines.some(p=>Math.abs(l.y-p.y)<8))lines.push(l)
  }
  lines.sort((a,b)=>a.y-b.y)
  const blocks=[]
  for(let i=1;i<lines.length;i++){
   const p=lines[i-1],q=lines[i],h=q.y-p.y,s=(p.slope+q.slope)/2
   if(h<12||Math.abs(p.a-q.a)>30||Math.abs(p.b-q.b)>30)continue
   const left=(p.a+q.a)/2,right=(p.b+q.b)/2,cy=(p.y+q.y)/2
   const peaks=[]
   for(let x=Math.max(2,Math.round(left)-10);x<=Math.min(W-3,right+10);x++){
    let n=0,solid=0
    const top=p.y+Math.round((x-W/2)*p.slope)+1,end=q.y+Math.round((x-W/2)*q.slope)-1
    for(let y=top;y<end;y++){
     const pos=y*W+x-Math.round((y-cy)*s)
     if(m[pos])solid++
     if(m[pos]||m[pos-1]||m[pos+1])n++
    }
    if(n>(h<55 ? .91 : .78)*(end-top)&&solid>(h<55 ? .60 : .22)*(end-top))peaks.push(x)
   }
   let bars=group(peaks,x=>x,4).map(g=>mid(g))
   const a=bars.filter(x=>Math.abs(x-left)<15).at(-1),b=bars.find(x=>Math.abs(x-right)<15)
   if(a==null||b==null)continue
   bars=bars.filter(x=>x>=a&&x<=b)
   if(bars.length<3)continue
   let block=blocks.at(-1)
   if(!block||block.bottom!==p||Math.abs(block.a-a)>16||Math.abs(block.b-b)>16){
    block={a,b,rows:[],ys:[p.y]};blocks.push(block)
   }
   block.bottom=q;block.ys.push(q.y);block.rows.push({bars,s,cy})
  }
  const fallback=blocks.map(({rows,ys})=>{
   const cy=(ys[0]+ys.at(-1))/2,s=mid(rows.map(r=>r.s))
   const edges=rows.map(r=>r.bars.map(x=>x+(r.cy-cy)*s))
   const xs=group(edges.flat(),x=>x,6).map(g=>mid(g)).filter(x=>
    rows.length<3||edges.filter(a=>a.some(v=>Math.abs(v-x)<=5)).length>=2||
    edges.some((a,i)=>ys[i+1]-ys[i]>55&&a.some(v=>Math.abs(v-x)<=5)))
   return {kind:'grid',xs:xs.map(x=>x*k),ys:ys.map(y=>y*k),slopes:rows.map(r=>r.s),
    joinX:(r,c)=>!edges[r].some(x=>Math.abs(xs[c]-x)<=5)}
  })
  return forms.concat(fallback.filter(t=>!forms.some(f=>Math.min(f.ys.at(-1),t.ys.at(-1))-Math.max(f.ys[0],t.ys[0])>6)))
   .sort((a,b)=>a.ys[0]-b.ys[0])
 }
 // A typeset equation can occupy several text baselines. Use ink-free
 // gutters to separate records without treating fraction bars as cell edges.
 function scientific(canvas,words,extra){
  if(!extra?.hs.length||!words.length)return []
  const lines=[]
  for(const g of group(extra.hs,l=>l.p,2)){
   for(const l of g.sort((a,b)=>a.a-b.a)){
    const last=lines.at(-1)
    if(last&&Math.abs(l.p-last.p)<2&&l.a<=last.b+3)last.b=Math.max(last.b,l.b)
    else lines.push({...l})
   }
  }
  const out=[],scale=canvas.width/1000
  for(const top of lines){
   if(top.b-top.a<180)continue
   const [head,end]=lines.filter(l=>l.p>top.p+4&&Math.abs(l.a-top.a)<4&&Math.abs(l.b-top.b)<4)
   if(!end||head.p-top.p>75||end.p-head.p<25)continue
   const body=words.filter(w=>w.y>head.p&&w.y<end.p&&w.x>=top.a-2&&w.r<=top.b+2)
   if(!body.some(w=>/[=∫√∑∏∂\x00-\x08]/u.test(w.text)))continue
   const bars=extra.vs.filter(l=>l.p>top.a+8&&l.p<top.b-8&&l.b>head.p&&l.a<end.p)
   const cuts=group(bars,l=>l.p,3).filter(g=>g.reduce((n,l)=>n+Math.min(l.b,end.p)-Math.max(l.a,head.p),0)>.7*(end.p-head.p)).map(g=>mid(g.map(l=>l.p)))
   if(!cuts.length){
    const labels=words.filter(w=>w.y>top.p&&w.y<head.p&&w.x>=top.a-2&&w.r<=top.b+2)
    const parts=chunks({row:labels.sort((a,b)=>a.x-b.x),h:mid(labels.map(w=>w.h))},1.5)
    for(let i=1;i<parts.length;i++){
     const x=(parts[i-1].r+parts[i].x)/2
     if(!body.some(w=>w.x<x&&w.r>x))cuts.push(x)
    }
   }
   if(!cuts.length)continue
   const xs=[top.a,...cuts,top.b]
   const profiles=xs.slice(1).map((b,i)=>{
    const x=Math.ceil(xs[i]*scale)+2,y=Math.round(head.p*scale)+2
    const width=Math.floor(b*scale)-2-x,height=Math.round(end.p*scale)-2-y
    if(width<4||height<4)return []
    const data=canvas.getContext('2d').getImageData(x,y,width,height).data
    let bands=[]
    for(let j=0;j<height;j++){
     let left=width,right=-1
     for(let k=0;k<width;k++){
      let p=(j*width+k)*4
      if(data[p+3]>100&&data[p]+data[p+1]+data[p+2]<670){left=Math.min(left,k);right=k}
     }
     if(right<0)continue
     let last=bands.at(-1)
     if(!last||j-last.bottom>Math.max(2,scale*1.8))bands.push(last={top:j,left,right})
     last.bottom=j;last.left=Math.min(left,last.left);last.right=Math.max(right,last.right)
    }
    return bands.map(a=>({x:(x+a.left)/scale,r:(x+a.right+1)/scale,y:(y+a.top)/scale,b:(y+a.bottom+1)/scale}))
   })
   const base=profiles.reduce((a,b)=>a.length>b.length?a:b)
   if(!base.length)continue
   const ys=[top.p,head.p]
   for(let i=1;i<base.length;i++){
    const y=(base[i-1].b+base[i].y)/2
    if(!profiles.some(col=>col.some(a=>a.y<y&&a.b>y)))ys.push(y)
   }
   const seams=group(bars.filter(l=>l.b>head.p+5&&l.b<end.p-5&&bars.some(b=>Math.abs(b.p-l.p)<2&&Math.abs(b.a-l.b)<2)),l=>l.b,3).map(g=>mid(g.map(l=>l.b)))
   if(seams.length&&seams.every(y=>!profiles.some(col=>col.some(a=>a.y<y-1&&a.b>y+1)))){
    ys.splice(2,ys.length-2,...seams)
   }
   ys.push(end.p)
   const t=fill({xs,ys,kind:'grid'},words)
   if(!t)continue
   for(const cell of t.cells){
    if(!cell.r)continue
    const bands=profiles[cell.c].filter(a=>a.y<ys[cell.r+1]&&a.b>ys[cell.r])
    if(!bands.length)continue
    if(!/[=∫√∑∏∂\x00-\x08]/u.test(cell.text)&&!cell.words.some(w=>/[\x00-\x08]/.test(w.text))&&cell.text.trim())continue
    cell.formula={x:Math.min(...bands.map(a=>a.x)),r:Math.max(...bands.map(a=>a.r)),y:bands[0].y,b:bands.at(-1).b}
   }
   if(t.cells.some(c=>c.formula)){
    for(const c of t.cells)c.paper={header:c.r===0,divider:c.c>0&&bars.some(l=>Math.abs(l.p-xs[c.c])<3)}
    out.push(t)
   }
  }
  return out
 }
 function detect(canvas,words,extra,grids){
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
  if(extra?.hs.length&&extra.vs.length){
   for(let t of ruled(extra,words)){
    let i=tables.findIndex(b=>Math.abs(b.xs[0]-t.xs[0])<5&&Math.abs(b.xs.at(-1)-t.xs.at(-1))<5&&
     Math.abs(b.ys[0]-t.ys[0])<5&&Math.abs(b.ys.at(-1)-t.ys.at(-1))<5)
    if(i>=0&&t.rows>=tables[i].rows)tables[i]=t
   }
  }
  if(grids?.length){
   tables=tables.filter(t=>{
    if((t.ys.at(-1)-t.ys[0])/t.rows<9)return false
    if(t.xs.at(-1)-t.xs[0]<90)return false
    return !grids.some(g=>g.xs[0]<t.xs.at(-1)&&g.xs.at(-1)>t.xs[0]&&g.ys[0]<t.ys.at(-1)+5&&g.ys.at(-1)>t.ys[0]-5)
   })
   tables.unshift(...grids.map(g=>fill(g,words)).filter(Boolean))
  }
  if(!words.length)return tables
  for(const t of scientific(canvas,words,extra)){
   tables=tables.filter(b=>!inside(t,(b.xs[0]+b.xs.at(-1))/2,(b.ys[0]+b.ys.at(-1))/2))
   tables.unshift(t)
  }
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
    if(t&&(!grids?.length||t.cols>=3||t.cells.some(c=>/\d/.test(c.text))))tables.push(t)
  }
  let rows=[]
  function flush(){
   if(rows.length>=3){
    let t=free(rows)
    if(t&&(t.cols>=3||t.cells.filter(c=>/\d/.test(c.text)).length>=2)){
     // A paragraph beside a plot or another column is not a borderless table.
     const prose=t.cells.filter(c=>c.text.length>28&&c.text.split(/\s+/).length>=5)
     if(!prose.some(c=>prose.filter(p=>p.c===c.c).length>=Math.ceil(t.rows*.5)))tables.push(t)
    }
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
 return {detect,frame,fill,inside,index,textOf,vectorRules,scanGrids}
})()
