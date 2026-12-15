let trail=[]
function saveLocation(){
 let el=reader.children[at]
 if(!el)return
 trail.push({id:current().id,frac:(reader.scrollTop-el.offsetTop)/el.offsetHeight})
 if(trail.length>50)trail.shift()
 $('back').hidden=false
}
actions.back=()=>{
 while(trail.length){
 let t=trail.pop(),idx=pages.findIndex(p=>p.id===t.id)
 if(idx<0)continue
 goto(idx)
 let el=reader.children[idx];reader.scrollTop=el.offsetTop+t.frac*el.offsetHeight
 break
 }
 $('back').hidden=!trail.length
}
async function follow(d,dest){
 try{
 let target=typeof dest==='string'?await d.view.getDestination(dest):dest
 let n=typeof target[0]==='number'?target[0]:await d.view.getPageIndex(target[0])
 let idx=pages.findIndex(p=>origin(p)===d&&p.n===n+1)
 if(idx<0||grid)throw Error()
 saveLocation();goto(idx)
 let y=target[1]?.name==='XYZ'?target[3]:target[1]?.name==='FitH'?target[2]:null
 if(y!=null){
 let pg=await d.view.getPage(n+1)
 let vp=pg.getViewport({scale,rotation:pg.rotate+pages[idx].r}),pt=vp.convertToViewportPoint(target[2]||0,y)
 if(reader.children[idx])reader.scrollTop=reader.children[idx].offsetTop+Math.max(-18,pt[1]-80)
 }
 }catch{warn('当前文档中找不到此页')}
}
async function links(el,pg,vp){
 let annotations=await pg.getAnnotations({intent:'display'})
 if(!el.isConnected||!el.visible)return
 for(let a of annotations){
 if(a.subtype!=='Link'||!a.dest||!a.rect)continue
 let [x,y,u,v]=vp.convertToViewportRectangle(a.rect)
 let link=document.createElement('a')
 link.className='pdfLink';link.title='跳至引用位置';link.href='#'
 position(link,{x:Math.min(x,u)/vp.width,y:Math.min(y,v)/vp.height,w:Math.abs(u-x)/vp.width,h:Math.abs(v-y)/vp.height})
 link.onclick=e=>{e.preventDefault();follow(origin(el.item),a.dest)}
 el.insertBefore(link,el.querySelector('.mark'))
 }
}
