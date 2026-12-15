function tabs(id,k){[...$(id).children].forEach((b,i)=>b.classList.toggle('on',i===k))}
function summary(){
 tabs('formats',format?1:0);$('splitMethod').hidden=!format
 $('common').hidden=format===3;$('groups').hidden=format!==3;$('interval').hidden=format!==2
 $('save').disabled=true
 try{
 let g=groups(),n=g.reduce((s,a)=>s+a.length,0)
 $('summary').textContent=n+' 页，生成 '+g.length+' 份 PDF'+(g.length>1?'，打包为 ZIP':'')
 $('save').textContent=g.length===1?'导出 PDF':'导出 ZIP';$('save').disabled=false
 }catch(e){$('summary').textContent=e.message}
}
actions.split=()=>{
 document.querySelector('[data-range=selected]').disabled=!selected.size;format=0;$('step').value=1;$('method').selectedIndex=0;$('range').value=''
 $('parts').value='';$('name').value=origin(activePages()[0]).name.replace(/\.pdf$/i,'').slice(0,50)+(grid&&docs.length>1?'_合并':'_副本')
 if(grid&&selected.size)document.querySelector('[data-range=selected]').click()
 $('exportBox').showModal();summary()
}
$('exportBox').oninput=summary
$('method').onchange=()=>{format=2+$('method').selectedIndex;summary()}
all('#formats button').forEach((b,i)=>b.onclick=()=>{format=i?2+$('method').selectedIndex:0;summary()})
all('[data-range]').forEach(b=>b.onclick=()=>{
 let r=b.dataset.range;if(r==='even'&&activeIndices().length<2)return
 $('range').value=r==='all'?'':r==='current'?activeIndices().indexOf(at)+1:activePages().flatMap((p,i)=>(r==='selected'?selected.has(p.id):i%2===Number(r==='even'))?[i+1]:[]).join(',')
 summary()
})
let joinDraft=null,interleave=false
function setMergeMode(alternate){
 interleave=alternate
 tabs('mergeMode',Number(alternate))
 Array.from($('mergeMode').children).forEach((b,i)=>b.setAttribute('aria-pressed',i===Number(alternate)))
 $('mergeHint').textContent=alternate?'每份文件轮流取一页，剩余页依次接在末尾。':'按文件顺序合并。输入原页码（如 1, 3-5），留空取全部。'
}
all('#mergeMode button').forEach((b,i)=>b.onclick=()=>{setMergeMode(i===1);sample()})
function mergeOrder(parts){
 if(!interleave)return parts.flat()
 const out=[]
 let active=parts.filter(p=>p.length)
 for(let i=0;active.length;i++){
 for(let part of active)out.push(part[i])
 active=active.filter(part=>part.length>i+1)
 }
 return out
}
function sample(){
 let total=0,error='',preview=[]
 for(let [j,row] of joinDraft.entries()){
 let item=$('sources').children[j],input=item.querySelector('input'),count=item.querySelector('small')
 let n=docs[row.i].items.length
 try{
 let nums=ranges(row.range,n),size=nums.length
 if(interleave)preview.push(nums.slice(0,6).map(num=>title(row.i)+num))
 total+=size;count.textContent=size+' / '+n+' 页'
 input.removeAttribute('aria-invalid')
 }catch(e){
 input.setAttribute('aria-invalid','true');count.textContent='共 '+n+' 页'
 if(!error)error=title(row.i)+'：'+e.message
 }
 }
 if(interleave&&!error&&new Set(joinDraft.map(row=>row.i)).size<2)error='交叉合并需要至少两份 PDF'
 $('sample').setAttribute('role',error?'alert':'status')
 $('sample').textContent=error||(!joinDraft.length?'':new Set(joinDraft.map(r=>r.i)).size+' 份文件 · 共 '+total+' 页')
 if(interleave&&!error)$('sample').textContent+='　'+mergeOrder(preview).slice(0,6).join(' → ')+(total>6?' …':'')
 $('apply').disabled=!!error||!joinDraft.length
}
function showSources(){
 $('sources').replaceChildren()
 joinDraft.forEach((row,j)=>{
 let d=docs[row.i],el=document.createElement('div')
 el.className='source'
 el.innerHTML='<div class="line"><strong></strong><button title="上移">'+icon('up')+'</button><button title="下移">'+icon('down')+'</button><button title="移除此项">'+icon('x')+'</button></div><div class="line"><input placeholder="全部页面"><small></small></div>'
 let name=el.querySelector('strong')
 name.textContent=title(row.i)+'　'+d.name;name.title=d.name
 let input=el.querySelector('input');input.value=row.range;input.setAttribute('aria-label',d.name+' 页码')
 input.oninput=()=>{row.range=input.value;sample()}
 el.querySelectorAll('button').forEach((b,k)=>{
 b.setAttribute('aria-label',b.title+'：'+d.name)
 if(k===2){b.onclick=()=>{joinDraft.splice(j,1);showSources()};return}
 let t=j+(k?1:-1);b.disabled=t<0||t>=joinDraft.length
 b.onclick=()=>{[joinDraft[j],joinDraft[t]]=[joinDraft[t],joinDraft[j]];showSources();$('sources').children[t].scrollIntoView({block:'nearest'})}
 })
 $('sources').append(el)
 })
 sample()
}
actions.join=(append=false)=>{
 if(!append||!joinDraft){
 joinDraft=[];setMergeMode(false)
 $('mergeName').value='合并文档'
 if(grid&&selected.size){
 for(let page of pages){
 if(!selected.has(page.id))continue
 let previous=joinDraft.at(-1)
 if(previous?.i===page.d){previous.range+=','+page.n;previous.items.push(page)}
 else joinDraft.push({i:page.d,range:String(page.n),items:[page]})


 }
 }
 }
 if(append||!joinDraft.length)for(let i=append?joinDraft.known:0;i<docs.length;i++)joinDraft.push({i,range:''})
 joinDraft.known=docs.length
 showSources()
 if(!$('combine').open){$('combine').showModal();$('combine').focus()}
 if(append)$('sources').scrollTop=$('sources').scrollHeight
}
function mergePages(){
 const parts=joinDraft.map(row=>{
 // Keep independently edited duplicates when the suggested range is unchanged.
 if(row.items&&row.range===row.items.map(p=>p.n).join(','))return row.items
 return sequence(docs[row.i],row.range)
 })
 return mergeOrder(parts)
}
$('apply').onclick=async()=>{
 if($('apply').disabled||!joinDraft?.length)return
 let list=mergePages(),name=outputName($('mergeName').value,'合并文档')
 $('apply').disabled=true
 $('combine').close()
 try{
 progress('正在合并 '+list.length+' 页…')
 await new Promise(r=>setTimeout(r,35))
 let bytes=await build(list)
 progress('正在保存…')
 if(await output(bytes,name+'.pdf')){
 markExported(list)
 warn('已导出 '+list.length+' 页 · '+name+'.pdf')
 }else $('combine').showModal()
 }catch(e){
 $('combine').showModal();$('sample').setAttribute('role','alert')
 $('sample').textContent='合并失败：'+e.message
 }finally{progress();$('apply').disabled=false}
}
$('combine').addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!e.isComposing&&e.target.matches('input')){e.preventDefault();$('apply').click()}
})

