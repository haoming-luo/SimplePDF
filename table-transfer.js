// One selection, two clipboard representations. No untrusted markup from the PDF.
const tableTransfer=(()=>{
 function range(t,a=t.map[0][0],b=t.map.at(-1).at(-1)){
  let top=Math.min(a.r,b.r),left=Math.min(a.c,b.c)
  let bottom=Math.max(a.r+a.rs,b.r+b.rs),right=Math.max(a.c+a.cs,b.c+b.cs)
  // Avoid splitting a merged cell along the boundary of a selection.
  let more=true
  while(more){
   more=false
   for(const c of t.cells){
    if(c.r>=bottom||c.c>=right||c.r+c.rs<=top||c.c+c.cs<=left)continue
    if(c.r>=top&&c.c>=left&&c.r+c.rs<=bottom&&c.c+c.cs<=right)continue
    top=Math.min(top,c.r);bottom=Math.max(bottom,c.r+c.rs)
    left=Math.min(left,c.c);right=Math.max(right,c.c+c.cs);more=true
   }
  }
  return {top,left,bottom,right}
 }
 function slice(t,{top,left,bottom,right}=range(t)){
  return t.map.slice(top,bottom).map((row,i)=>row.slice(left,right).map((cell,j)=>
   cell.r===top+i&&cell.c===left+j?{rs:cell.rs,cs:cell.cs,text:cell.image?'[公式]':cell.text,
    ...(cell.paper?{paper:cell.paper}:{}),...(cell.image?{image:cell.image,imageWidth:cell.imageWidth}:{})}:null))
 }
 function sameHeader(a,b){
  let key=r=>r.map(c=>c?.text.replace(/\s/g,'')||'').join('\t')
  const labels=a.filter(c=>c?.text)
  return labels.some(c=>/[A-Za-z\p{Script=Han}]/u.test(c.text))&&
   !labels.some(c=>/^[-+]?\d+(?:[.,]\d+)?$/.test(c.text))&&
   key(a)===key(b)&&a.every((c,i)=>c?.cs===b[i]?.cs&&c?.rs===b[i]?.rs)
 }
 function join(list){
  let rows=slice(list[0])
  for(let i=1;i<list.length;i++){
   const a=list[i-1],b=list[i],next=slice(b)
   if(a.cols!==b.cols)throw Error('列数不一致')
   let skip=0,span=0
   while(skip<next.length-1&&skip<rows.length&&skip<4&&sameHeader(rows[skip],next[skip])){
    for(let c of next[skip])if(c)span=Math.max(span,skip+c.rs)
    skip++
    if(skip>=span)break
   }
   if(skip<span)skip=0
   next.splice(0,skip)
   const prev=rows.at(-1),first=next[0]
   // A cut row often resumes with blank key fields. Keep existing spans
   // intact and append only text that belongs to the same column.
   if(!skip&&a.slopes&&b.slopes&&first.length>=3&&
      !first[0]?.text&&(!first[1]?.text||first[1].text.length<=2&&/\d/.test(prev[1]?.text||''))&&first.some(c=>c?.text)&&
      first.every((c,j)=>c?.rs===1&&c.cs===1&&(!c.text||prev[j]?.cs===1))&&
      (next.length===1||b.ys[1]-b.ys[0]<.7*(b.ys[2]-b.ys[1]))){
    first.forEach((c,j)=>{if(c.text)prev[j].text+=c.text})
    rows.push(...next.slice(1))
    continue
   }
   if(!skip&&b.carry?.[0]&&!b.carry.every(Boolean)&&first[0]?.cs===1){
    const prior=rows.findLast(r=>r[0])?.[0]
    if(prior?.cs===1){
     const splitRow=a.ys.at(-1)-a.ys.at(-2)<.72*(a.ys.at(-2)-a.ys.at(-3))&&
      b.ys[1]-b.ys[0]<.72*(b.ys[2]-b.ys[1])&&
      first.slice(1).every((c,j)=>c?.rs===1&&prev[j+1]?.rs===1&&c.cs===prev[j+1].cs)
     prior.text+=first[0].text
     prior.rs+=first[0].rs-(splitRow?1:0)
     first[0]=null
     if(splitRow){
      first.forEach((c,j)=>{if(c)prev[j].text+=c.text})
      next.shift()
     }
    }
   }
   if(a.openEnd&&b.openStart&&prev.every((c,j)=>c&&c.rs===1&&first[j]?.rs===1&&c.cs===first[j].cs)&&
      prev.some((c,j)=>c.text&&first[j].text&&!/^[\d.,+-]+$/.test(c.text))&&
      prev.every((c,j)=>!c.text||!first[j].text||!/\d$/.test(c.text)||!/^\d/.test(first[j].text))){
    prev.forEach((c,j)=>{let s=first[j].text
     c.text+=/[a-z]$/i.test(c.text)&&/^[a-z]/i.test(s)?' '+s:s
    })
    next.shift()
   }
   rows.push(...next)
  }
  return rows
 }
 const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 function formats(rows,widths){
  let total=widths.reduce((a,b)=>a+b,0)
  const pct=(i,n)=>100*widths.slice(i,i+n).reduce((a,b)=>a+b,0)/total
  let plain=rows.map(row=>row.map(c=>c?.text.replace(/[\t\r\n]+/g,' ')||'').join('\t')).join('\n')
  let html='<table border="1" cellspacing="0" cellpadding="4" width="100%" style="border-collapse:collapse;width:100%;table-layout:fixed"><colgroup>'
  for(let i=0;i<widths.length;i++)html+='<col style="width:'+pct(i,1).toFixed(2)+'%">'
  html+='</colgroup><tbody>'
  if(rows[0]?.[0]?.paper)html=html.replace('border="1"','border="0"')
  for(const row of rows){
   html+='<tr>'
   row.forEach((c,i)=>{
    if(!c)return
    const content=c.image?'<img src="'+esc(c.image)+'" width="'+Number(c.imageWidth)+'" alt="公式" style="max-width:100%;height:auto">':esc(c.text).replace(/\n/g,'<br>')
    const rule='0.6pt solid #333;'
    const border=c.paper?'text-align:center;border:none;'+(row===rows[0]?'border-top:'+rule:'')+(row===rows.at(-1)||c.paper.header?'border-bottom:'+rule:'')+(i&&c.paper.divider?'border-left:'+rule:''):'border:0.5pt solid #777777;'
    html+='<td'+(c.rs>1?' rowspan="'+c.rs+'"':'')+(c.cs>1?' colspan="'+c.cs+'"':'')+' style="width:'+pct(i,c.cs).toFixed(2)+'%;'+border+'padding:3pt 5pt;vertical-align:middle;font-size:10.5pt">'+content+'</td>'
   })
   html+='</tr>'
  }
  return {plain,html:html+'</tbody></table>'}
 }
 function event(e,data){
  e.preventDefault();e.stopImmediatePropagation()
  e.clipboardData.setData('text/plain',data.plain)
  e.clipboardData.setData('text/html',data.html)
 }
 async function copy(data){
  if(native){
   return window.webkit.messageHandlers.tableCopy.postMessage({html:'<html><head><meta charset="UTF-8"></head><body>'+data.html+'</body></html>',plain:data.plain})
  }
  let sent=false
  const send=e=>{event(e,data);sent=true}
  window.addEventListener('copy',send,true)
  try{document.execCommand('copy')}catch{}finally{window.removeEventListener('copy',send,true)}
  if(sent)return
  await navigator.clipboard.write([new ClipboardItem({
   'text/plain':new Blob([data.plain],{type:'text/plain'}),
   'text/html':new Blob([data.html],{type:'text/html'})
  })])
 }
 return {range,slice,sameHeader,join,formats,event,copy}
})()
