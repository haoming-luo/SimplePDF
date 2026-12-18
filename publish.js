const numberFonts=['Helvetica','Times-Roman','Courier']
const cssFonts=['Helvetica,Arial,sans-serif','Times New Roman,serif','Courier New,monospace']
let numberPos=4
for(let [i,name] of ['左上','顶部居中','右上','左下','底部居中','右下'].entries()){
 let b=document.createElement('button')
 b.title=name;b.setAttribute('aria-label',name)
 b.onclick=()=>{numberPos=i;numberPreview()}
 $('numberPosition').append(b)
}
function numberSettings(){
 return {pos:numberPos,font:$('numberFont').selectedIndex,size:+$('numberSize').value,first:+$('numberFirst').value,from:+$('numberFrom').value}
}
function numberPreview(){
 const f=numberSettings()
 let valid=Array.from($('numberDialog').querySelectorAll('input')).every(n=>n.value!==''&&n.validity.valid)
 $('applyNumber').disabled=!valid
 for(let [i,b] of [...$('numberPosition').children].entries()){
 b.setAttribute('aria-pressed',i===f.pos)
 b.textContent=i===f.pos?String(f.first):''
 b.style.fontFamily=cssFonts[f.font]
 }
 $('numberInfo').textContent=valid?'第 '+f.from+'–'+pages.length+' 页，编号 '+f.first+'–'+(f.first+pages.length-f.from):'请检查起始页、编号和字号'
}
$('numberDialog').oninput=numberPreview
actions.folio=()=>{
 const prior=pages.find(p=>p.folio)?.folio
 $('numberFrom').max=pages.length
 $('numberFrom').value=Math.min(pages.length,prior?.from??1)
 $('numberFirst').value=prior?.first??1
 $('numberSize').value=prior?.size??11
 $('numberFont').selectedIndex=prior?.font??0
 numberPos=prior?.pos??4
 $('removeNumber').hidden=!prior
 $('numberDialog').querySelector('h2').textContent=prior?'编辑页码':'添加页码'
 $('numberPosition').children[numberPos].autofocus=true
 numberPreview();$('numberDialog').showModal();$('numberPosition').children[numberPos].autofocus=false
}
function renumber(list){
 const f=list.find(p=>p.folio)?.folio
 if(!f)return list
 return list.map((p,i)=>{
 let value=f.first+i+1-f.from
 if(i+1<f.from)return p.folio?{...p,folio:undefined}:p
 if(p.folio?.value===value&&p.folio.series===f.series)return p
 return {...p,folio:{...f,value}}
 })
}
function setNumbers(clear){
 let f=numberSettings(),series=++uid
 $('numberDialog').close()
 const next=pages.map((p,i)=>({...p,folio:clear||i+1<f.from?undefined:{...f,series,value:f.first+i+1-f.from}}))
 commit(next,at,docs,grid?[]:selected,clear?'移除页码':'设置页码')
}
$('applyNumber').onclick=()=>setNumbers(false)
$('removeNumber').onclick=()=>setNumbers(true)
function paintFolio(el,p){
 el.querySelector('.folio')?.remove()
 const f=p.folio
 if(!f)return
 const {w,h}=dims(p),label=document.createElement('span')
 label.className='folio';label.textContent=f.value
 label.style.fontFamily=cssFonts[f.font]
 label.style.fontSize=(100*f.size/w)+'cqw'
 label.style.textAlign=['left','center','right'][f.pos%3]
 label.style.left=label.style.right=Math.min(24/w,.08)*100+'%'
 label.style.top=((f.pos<3?1:-1)*Math.min(24/h,.1)*100+(f.pos<3?0:100))+'%'
 el.append(label)
}
async function drawFolio(out,page,f,fonts,angle,x,y,W,H){
 if(!fonts.has(f.font))fonts.set(f.font,await out.embedFont(numberFonts[f.font]))
 let font=fonts.get(f.font),text=String(f.value),size=f.size
 let width=font.widthOfTextAtSize(text,size),margin=Math.min(24,W*.08)
 let u=[margin,(W-width)/2,W-width-margin][f.pos%3]
 let v=(f.pos<3?H-Math.min(24,H*.1):Math.min(24,H*.1))-size*.34
 let [a,b]=({0:[u,v],90:[H-v,u],180:[W-u,H-v],270:[v,W-u]})[angle]
 page.drawText(text,{x:x+a,y:y+b,size,font,rotate:PDFLib.degrees(angle)})
}

// Resolve original PDF destinations once. Store edits on pages, not on row indices.
async function originalEntries(d){
 if(!d.bookmarks)d.bookmarks=(async()=>{
 let entries=[]
 async function walk(items,level){
 for(let item of items){
 let n
 try{
 let dest=typeof item.dest==='string'?await d.view.getDestination(item.dest):item.dest
 n=typeof dest[0]==='number'?dest[0]:await d.view.getPageIndex(dest[0])
 }catch{}
 if(Number.isInteger(n))entries.push({n:n+1,title:item.title,level})
 if(item.items?.length)await walk(item.items,level+1)
 }
 }
 await walk(await d.view.getOutline()||[],1)
 return entries
 })()
 return d.bookmarks
}
async function entriesFor(list){
 const seen=new Set(),rows=[],byDoc=new Map()
 for(let [index,p] of list.entries()){
 let d=origin(p),key=d.key+':'+p.n
 let entries=p.toc
 if(entries===undefined&&!seen.has(key)){
 if(!byDoc.has(d)){
 let map=new Map()
 for(let item of await originalEntries(d)){
 if(!map.has(item.n))map.set(item.n,[])
 map.get(item.n).push(item)
 }
 byDoc.set(d,map)
 }
 entries=byDoc.get(d).get(p.n)
 }
 seen.add(key)
 for(let item of entries||[])rows.push({page:index+1,title:item.title,level:item.level,rank:item.rank,group:item.group})
 }
 // Keep each edited outline in the author's order, even for non-monotone destinations.
 const groups=new Map()
 for(let [index,row] of rows.entries()){
  if(!row.group)continue
  if(!groups.has(row.group))groups.set(row.group,[])
  groups.get(row.group).push(index)
 }
 for(let indices of groups.values()){
  const sorted=indices.map(i=>rows[i]).sort((a,b)=>a.rank-b.rank)
  indices.forEach((idx,j)=>rows[idx]=sorted[j])
 }
 let prev=0
 for(let row of rows)prev=row.level=Math.min(row.level,prev+1)
 return rows
}
function addTocRow(page=activeIndices().indexOf(at)+1,title='',level=1){
 const row=document.createElement('div')
 row.className='tocRow'
 row.innerHTML='<input type="number" min="1" aria-label="页码"><input placeholder="输入标题" aria-label="标题"><select aria-label="级别"></select><div class="tocTools"></div>'
 const [num,text,depth,tools]=row.children
 num.max=activeIndices().length;num.value=page;text.value=title
 for(let i=1;i<=Math.max(5,level);i++)depth.add(new Option(i+' 级',i))
 depth.value=level
 function button(label,key,fn){
  let b=document.createElement('button')
  b.title=label;b.setAttribute('aria-label',label);b.innerHTML=icon(key)
  b.onclick=fn;tools.append(b)
 }
 button('在下方插入','plus',()=>insertToc(row))
 button('上移','up',()=>moveToc(row,-1))
 button('下移','down',()=>moveToc(row,1))
 button('删除条目','x',()=>{row.remove();validateToc()})
 $('tocRows').append(row)
 return text
}
function insertToc(row){
 const [n,,level]=row.children
 let next=Number(row.nextElementSibling?.firstChild.value)
 let page=Math.min(activeIndices().length,(+n.value||1)+(next&&next<=+n.value?0:1))
 const field=addTocRow(page,'',+level.value)
 row.after(field.parentNode);validateToc();field.focus()
 field.scrollIntoView({block:'nearest'})
}
function moveToc(row,dir){
 const other=dir<0?row.previousElementSibling:row.nextElementSibling
 if(!other)return
 if(dir<0)other.before(row);else other.after(row)
 row.children[1].focus({preventScroll:true})
 row.scrollIntoView({block:'nearest'});validateToc()
}
function tocValues(){
 return [...$('tocRows').children].map(row=>{
 const [n,t,l]=row.children
 return {page:+n.value,title:t.value.trim(),level:+l.value}
 })
}
function validateToc(){
 let error='',prev=0
 const rows=tocValues()
 for(let [i,r] of rows.entries()){
 if(!Number.isInteger(r.page)||r.page<1||r.page>activeIndices().length)error='第 '+(i+1)+' 行：页码应在 1–'+activeIndices().length+' 之间'
 else if(!r.title)error='请填写第 '+(i+1)+' 行标题'
 if(error)break
 }
 for(let row of rows){
 if(!error&&row.level>prev+1)error=prev?'目录不能跳级，请先添加 '+(prev+1)+' 级标题':'第一条目录应为 1 级'
 prev=row.level
 }
 $('tocInfo').textContent=error||(rows.length?'回车在下方插入 · ⌥ / Alt + ↑ ↓ 移动条目':'应用后将清空目录')
 for(let el of $('tocRows').children){
  el.lastChild.children[1].disabled=!el.previousElementSibling
  el.lastChild.children[2].disabled=!el.nextElementSibling
 }
 $('applyToc').disabled=!!error
}
$('tocRows').oninput=validateToc
$('addEntry').onclick=()=>{
 let last=tocValues().at(-1)
 addTocRow(last?Math.min(activeIndices().length,last.page+1):activeIndices().indexOf(at)+1,'',last?.level||1).focus()
 validateToc()
}
$('tocRows').onkeydown=e=>{
 if(e.altKey&&!e.isComposing&&['ArrowUp','ArrowDown'].includes(e.key)){
  e.preventDefault();moveToc(e.target.closest('.tocRow'),e.key==='ArrowUp'?-1:1);return
 }
 if(e.key==='Enter'&&!e.isComposing&&e.target.tagName==='INPUT'){
 e.preventDefault()
 if(e.target.type==='number')e.target.nextSibling.focus()
 else if(e.target.value.trim())insertToc(e.target.closest('.tocRow'))
 }
}
actions.toc=async()=>{
 progress('正在读取目录…')
 try{
 const rows=await entriesFor(activePages())
 $('tocRows').replaceChildren()
 for(let r of rows)addTocRow(r.page,r.title,r.level)
 if(!rows.length)addTocRow()
 validateToc();$('tocDialog').showModal()
 if(!rows.length)$('tocRows').firstChild.children[1].focus()
 }catch{warn('无法读取原有目录')}finally{progress()}
}
$('applyToc').onclick=()=>{
 const order=activeIndices(),next=pages.slice()
 for(let i of order)next[i]={...pages[i],toc:[]}
 const group=++uid
 for(let [rank,r] of tocValues().entries())next[order[r.page-1]].toc.push({title:r.title,level:r.level,rank,group})
 $('tocDialog').close()
 if(!grid){showOutline=true;side=true}
 commit(next,at,docs,grid?[]:selected,'编辑目录')
}
async function writeBookmarks(out,list,full){
 if(full&&list.every(p=>p.toc===undefined))return
 const rows=await entriesFor(list)
 const {PDFName,PDFHexString}=PDFLib,ctx=out.context
 const name=PDFName.of('Outlines')
 if(!rows.length){out.catalog.delete(name);return}
 const root={ref:ctx.nextRef(),kids:[]},stack=[root]
 for(let row of rows){
 stack.length=row.level
 const parent=stack.at(-1),node={ref:ctx.nextRef(),kids:[],row}
 parent.kids.push(node);stack.push(node)
 }
 function register(parent){
 let count=0
 for(let [i,node] of parent.kids.entries()){
 const {row,kids}=node
 const obj={Title:PDFHexString.fromText(row.title),Parent:parent.ref,Dest:[out.getPage(row.page-1).ref,'Fit']}
 if(i)obj.Prev=parent.kids[i-1].ref
 if(i+1<parent.kids.length)obj.Next=parent.kids[i+1].ref
 if(kids.length){
 obj.First=kids[0].ref;obj.Last=kids.at(-1).ref;obj.Count=register(node)
 }
 count+=1+(obj.Count||0)

 ctx.assign(node.ref,ctx.obj(obj))
 }
 return count
 }
 const count=register(root)
 ctx.assign(root.ref,ctx.obj({Type:'Outlines',First:root.kids[0].ref,Last:root.kids.at(-1).ref,Count:count}))
 out.catalog.set(name,root.ref)
}
