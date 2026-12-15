function ranges(s,n){
 if(!n)throw Error('请先添加页面')
 s=s.trim().replace(/[，、]/g,',').replace(/[–—~至]/g,'-')
 if(!s)return Array.from({length:n},(_,i)=>i+1)
 let ids=[]
 for(const part of s.split(',')){
 let m=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/)
 if(!m)throw Error('请用逗号或短横线指定页码')
 let a=+m[1],b=+(m[2]||a)
 if(Math.min(a,b)<1||Math.max(a,b)>n)throw Error('页码范围为 1–'+n)
 for(let i=a;;i+=Math.sign(b-a)){ids.push(i);if(i===b)break}
 }
 return ids
}
function sequence(d,range){
 let original=d.items[0].d,existing=new Map()
 for(let p of pages)if(p.d===original&&!existing.has(p.n))existing.set(p.n,p)
 return ranges(range,d.items.length).map(n=>({...existing.get(n)||d.items[n-1],id:++uid}))
}
function groups(){
 let get=s=>ranges(s,pages.length).map(i=>pages[i-1])
 
 let k=format
 if(k===3){let parts=$('parts').value.split(/[;；]/);if(parts.some(p=>!p.trim()))throw Error('请填入每组页码');return parts.map(get)}
 let a=get($('range').value)
 if(!k)return [a]
 let n=k===1?1:+$('step').value
 if(!Number.isInteger(n)||n<1)throw Error('请输入正整数')
 let out=[]
 for(let i=0;i<a.length;i+=n)out.push(a.slice(i,i+n))
 return out
}
actions.rotate=async()=>{
 progress('正在旋转…')
 try{
 let next=[]
 for(let p of pages){
 if(!selected.has(p.id)){next.push(p);continue}
 let rotated=[]
 for(let m of p.marks){
 let img=new Image();img.src=m.src;await img.decode()
 let c=document.createElement('canvas');c.width=img.height;c.height=img.width
 let ctx=c.getContext('2d');ctx.translate(0,c.height);ctx.rotate(-Math.PI/2);ctx.drawImage(img,0,0)
 rotated.push({...m,text:null,x:m.y,y:1-m.x-m.w,w:m.h,h:m.w,src:c.toDataURL()})
 }
 next.push({...p,r:(p.r+270)%360,marks:rotated})
 }
 commit(next,at,docs,selected)
 }finally{progress()}
}
async function build(list){
 let full=docs.length===1&&list.length===docs[0].items.length&&list.every((p,i)=>p.n===i+1)
 let out=full?await PDF.load(await docs[0].pdf.save(),{updateMetadata:false}):await PDF.create(),byDoc=new Map(),copies=new Map()
 if(!full)list.forEach((p,i)=>{if(!byDoc.has(p.d))byDoc.set(p.d,[]);byDoc.get(p.d).push(i)})
 for(let [d,ids] of byDoc){
 let buckets=[],counts=new Map()
 for(let i of ids){
 let n=list[i].n,k=counts.get(n)||0
 counts.set(n,k+1);(buckets[k]??=[]).push(i)
 }
 for(let batch of buckets){
 let chunk=await out.copyPages(docs[d].pdf,batch.map(i=>list[i].n-1))
 chunk.forEach((q,j)=>copies.set(batch[j],q))
 }
 }
 for(let i=0;i<list.length;i++){
 let p=list[i],q=full?out.getPage(i):out.addPage(copies.get(i)),angle=(q.getRotation().angle+p.r+360)%360
 q.setRotation(PDFLib.degrees(angle))
 let {x,y,width:w,height:h}=q.getCropBox(),W=angle%180?h:w,H=angle%180?w:h
 for(let m of p.marks){
 let img=await out.embedPng(m.src),u=m.x*W,v=(1-m.y-m.h)*H
 let [a,b]=({0:[u,v],90:[w-v,u],180:[w-u,h-v],270:[v,h-u]})[angle]
 q.drawImage(img,{x:x+a,y:y+b,width:m.w*W,height:m.h*H,rotate:PDFLib.degrees(angle)})
 }
 }
 return out.save()
}
async function output(bytes,name){
 let disk=window.webkit?.messageHandlers?.disk
 if(disk){
 try{await disk.postMessage({start:'1'})
 for(let i=0;i<bytes.length;i+=393216){
 let raw=''
 for(let j=i;j<Math.min(bytes.length,i+393216);j+=16384)raw+=String.fromCharCode(...bytes.subarray(j,j+16384))
 await disk.postMessage({part:btoa(raw)})
 }
 return await disk.postMessage(name?{save:name}:{print:'1'})}catch(e){await disk.postMessage({abort:'1'});throw e}
 }
 let a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([bytes],{type:name.endsWith('.zip')?'application/zip':'application/pdf'}));document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);return true
}
$('save').onclick=async()=>{
 try{
 let g=groups(),name=$('name').value.trim().replace(/\.(pdf|zip)$/i,'').replace(/[\\/:*?"<>|]/g,'_')||'Simple PDF'
 $('exportBox').close();progress('正在生成 PDF…');await new Promise(r=>setTimeout(r,40))
 let data,ext='.pdf'
 if(g.length===1)data=await build(g[0])
 else{let zip=new JSZip();ext='.zip'
 for(let i=0;i<g.length;i++){progress('正在拆分 '+(i+1)+' / '+g.length);zip.file(name+'_'+String(i+1).padStart(3,'0')+'.pdf',await build(g[i]))}
 data=await zip.generateAsync({type:'uint8array'})}
 progress('正在保存…')
 if(await output(data,name+ext)){warn('已导出 '+g.length+' 份 PDF');if(native&&g.length===1&&g[0].length===pages.length&&g[0].every((p,i)=>p===pages[i])){savedPages=pages;markDirty(false);$('doc').lastChild.textContent=pages.length+' 页'}}
 }catch(e){warn('导出失败 '+e.message);console.error(e)}finally{progress()}
}
