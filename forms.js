function tabs(id,k){[...$(id).children].forEach((b,i)=>b.classList.toggle('on',i===k))}
function summary(){
 tabs('formats',format)
 $('common').hidden=format===3;$('groups').hidden=format!==3;$('interval').hidden=format!==2
 $('save').disabled=true
 try{
 let g=groups(),n=g.reduce((s,a)=>s+a.length,0)
 $('summary').textContent=n+' 页，生成 '+g.length+' 份 PDF'+(g.length>1?'，打包为 ZIP':'')
 $('save').textContent=g.length===1?'导出 PDF':'导出 ZIP';$('save').disabled=false
 }catch(e){$('summary').textContent=e.message}
}
actions.split=()=>{
 document.querySelector('[data-range=selected]').disabled=!selected.size;format=0;$('range').value=''
 $('parts').value='';$('name').value=docs[0].name.replace(/\.pdf$/i,'').slice(0,50)+(docs.length>1?'_合并':'_副本')
 $('exportBox').showModal();summary()
}
$('exportBox').oninput=summary
all('#formats button').forEach((b,i)=>b.onclick=()=>{format=i;summary()})
all('[data-range]').forEach(b=>b.onclick=()=>{
 let r=b.dataset.range;if(r==='even'&&pages.length<2)return
 $('range').value=r==='all'?'':r==='current'?at+1:pages.flatMap((p,i)=>(r==='selected'?selected.has(p.id):i%2===Number(r==='even'))?[i+1]:[]).join(',')
 summary()
})
let joinDraft=null
function sample(){
 let total=0,error=''
 for(let [j,row] of joinDraft.entries()){
 let item=$('sources').children[j],input=item.querySelector('input'),count=item.querySelector('small')
 let n=docs[row.i].items.length
 try{
 let size=ranges(row.range,n).length
 total+=size;count.textContent=size+' / '+n+' 页'
 input.removeAttribute('aria-invalid')
 }catch(e){
 input.setAttribute('aria-invalid','true');count.textContent='共 '+n+' 页'
 if(!error)error=title(row.i)+'：'+e.message
 }
 }
 $('sample').textContent=error||joinDraft.length+' 份文件 · 合并后共 '+total+' 页'
 $('apply').disabled=!!error
}
function showSources(){
 $('sources').replaceChildren()
 joinDraft.forEach((row,j)=>{
 let d=docs[row.i],el=document.createElement('div')
 el.className='source'
 el.innerHTML='<div class="line"><strong></strong><button title="上移">'+icon('up')+'</button><button title="下移">'+icon('down')+'</button></div><div class="line"><input placeholder="全部页面"><small></small></div>'
 let name=el.querySelector('strong')
 name.textContent=title(row.i)+'　'+d.name;name.title=d.name
 let input=el.querySelector('input');input.value=row.range;input.setAttribute('aria-label',d.name+' 页码')
 input.oninput=()=>{row.range=input.value;sample()}
 el.querySelectorAll('button').forEach((b,k)=>{
 let t=j+(k?1:-1);b.disabled=t<0||t>=joinDraft.length
 b.onclick=()=>{[joinDraft[j],joinDraft[t]]=[joinDraft[t],joinDraft[j]];showSources();$('sources').children[t].scrollIntoView({block:'nearest'})}
 })
 $('sources').append(el)
 })
 sample()
}
actions.join=(append=false)=>{
 if(!append||!joinDraft)joinDraft=[]
 for(let i=joinDraft.length;i<docs.length;i++)joinDraft.push({i,range:''})
 showSources()
 if(!$('combine').open)$('combine').showModal()
 if(append)$('sources').scrollTop=$('sources').scrollHeight
}
$('apply').onclick=()=>{
 let next=joinDraft.flatMap(row=>sequence(docs[row.i],row.range))
 $('combine').close();grid=true;commit(next,0,docs,null,'合并文件');warn('已合并 '+next.length+' 页，可继续调整顺序')
}

