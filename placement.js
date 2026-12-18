let placement=null
function contextual(e,items){
 e.stopPropagation();e.preventDefault()
 let m=$('context');m.replaceChildren()
 for(let [name,run] of items){
 let b=document.createElement('button');b.textContent=name
 b.onclick=()=>{m.hidden=true;run()};m.append(b)
 }
 m.hidden=false;m.style.left=Math.min(innerWidth-m.offsetWidth-6,e.clientX)+'px';m.style.top=Math.min(innerHeight-m.offsetHeight-6,e.clientY)+'px'
}
function paperMenu(e,el){
 if(window.getSelection()?.toString())return
 let r=el.getBoundingClientRect()
 function add(k){
 deselect();setTool('');at=anchor=el.index;selected=new Set([el.item.id]);sync()
 placement={page:el.item.id,x:(e.clientX-r.left)/r.width,y:(e.clientY-r.top)/r.height}
 actions[k]()
 }
 contextual(e,[...liveTables.menu(e,el),['在这里添加文字',()=>add('text')],['插入签名',()=>add('sign')],['插入图片',()=>add('image')]])
}
for(let n of ['writing','pad'])$(n).addEventListener('close',()=>placement=null)
$('image').oncancel=()=>placement=null
function markMenu(e,i,index,box,m){
 deselect();setTool('');active={i,index};box.classList.add('active')
 let ls=pages[i].marks.slice()
 let options=m.text?[['修改文字…',()=>writing(m,{i,index})]]:[]
 options.push(['复制一份',()=>change(i,[...ls,{...m,x:Math.min(1-m.w,m.x+.025),y:Math.min(1-m.h,m.y+.035)}],ls.length)])
 if(index<ls.length-1)options.push(['移到最前',()=>{ls.push(...ls.splice(index,1));change(i,ls,ls.length-1)}])
 if(index)options.push(['移到最后',()=>{ls.unshift(...ls.splice(index,1));change(i,ls,0)}])
 options.push(['删除',eraseMark]);contextual(e,options)
}
reader.addEventListener('scroll',()=>$('context').hidden=true)

