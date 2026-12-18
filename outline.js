let showOutline=false,outlineRevision=0
function clearSignature(){strokes=[];signatureImage=null}
$('outlineSwitch').onclick=()=>{showOutline=!showOutline;updateOutline();if(!showOutline)syncSidebar();layout(true);if(!showOutline)reveal(rail,rail.children[at])}
async function updateOutline(){
 let request=++outlineRevision
 $('editToc').hidden=!showOutline;rail.hidden=showOutline;$('outline').hidden=!showOutline;$('outlineSwitch').innerHTML=showOutline?icon('grid')+'缩略图':icon('list')+'目录'
 if(!showOutline||grid||!side)return
 let box=$('outline');box.replaceChildren()
 for(let [idx,d] of docs.entries()){
 if(idx!==current().d)continue
 let first=pages.findIndex(p=>p.d===idx)
 if(first<0)continue
 let file=document.createElement('button')
 file.textContent=d.name;file.className='file';file.onclick=()=>{saveLocation();goto(first)};box.append(file)
 if(pages.some(p=>p.d===idx&&p.toc!==undefined)){
 const indices=pages.flatMap((p,i)=>p.d===idx?[i]:[])
 const rows=await entriesFor(indices.map(i=>pages[i]))
 if(request!==outlineRevision)return
 for(let item of rows){
 const i=indices[item.page-1]
 let entry=document.createElement('button')
 entry.textContent=item.title
 entry.style.paddingLeft=10+12*Math.min(item.level-1,5)+'px'
 entry.onclick=()=>{saveLocation();goto(i);all('#outline button').forEach(b=>b.classList.toggle('current',b===entry))}
 box.append(entry)
 }
 if(!rows.length)box.append('暂无目录')
 continue
 }
 let items=[]
 try{items=await d.view.getOutline()||[]}catch{}
 if(request!==outlineRevision)return
 if(!items.length){
 let hint=document.createElement('small');hint.textContent='此文件没有内嵌目录';box.append(hint);continue
 }
 function tree(list,level){
 for(let item of list){
 let entry=document.createElement('button');entry.textContent=item.title;entry.style.paddingLeft=10+12*Math.min(level,5)+'px'
 entry.onclick=async()=>{
 try{
 let dest=typeof item.dest==='string'?await d.view.getDestination(item.dest):item.dest
 let n=typeof dest[0]==='number'?dest[0]:await d.view.getPageIndex(dest[0])
 let j=pages.findIndex(p=>p.d===idx&&p.n===n+1)
 if(j<0)throw Error()
 saveLocation();goto(j);all('#outline button').forEach(b=>b.classList.toggle('current',b===entry))
 }catch{warn('此目录项没有对应的文档页面')}
 }
 box.append(entry);if(item.items?.length)tree(item.items,level+1)
 }
 }
 tree(items,0)
 }
}

