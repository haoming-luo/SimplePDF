let signatureImage=null,favorites=[]
const signatureKey='simplepdf.signatures.v1'
try{favorites=JSON.parse(localStorage.getItem(signatureKey)||'[]').slice(0,3)}catch{}
function storeFavorites(next){
 try{localStorage.setItem(signatureKey,JSON.stringify(next));favorites=next;renderFavorites();return true}
 catch{$('sigStatus').textContent='无法保存到本机，请取消勾选后插入。';return false}
}
function rememberSignature(c){
 let src=c.toDataURL()
 if(favorites.includes(src))return true
 if(favorites.length===3){$('sigStatus').textContent='常用签名已满，请先移除一个。';return false}
 return storeFavorites([...favorites,src])
}
function renderFavorites(){
 $('favorites').replaceChildren()
 $('sigStatus').textContent='直接在下方手写，或导入签名图片。常用签名仅保存在这台设备上。'
 for(let i=0;i<3;i++){
 let box=document.createElement('div'),b=document.createElement('button')
 box.append(b);$('favorites').append(box)
 if(!favorites[i]){
 b.textContent='＋ 常用签名 '+(i+1)
 b.onclick=()=>{$('saveSig').checked=true;$('sigStatus').textContent='手写或导入图片，插入时自动保存。'}
 continue
 }
 let im=new Image();im.src=favorites[i];b.append(im);b.title='插入常用签名 '+(i+1)
 b.onclick=async()=>{
 await im.decode()
 let c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight
 c.getContext('2d').drawImage(im,0,0);stamp(c,.22);$('pad').close()
 }
 let del=document.createElement('button');del.title='移除本机签名';del.className='forget';del.innerHTML=icon('x')
 del.onclick=()=>storeFavorites(favorites.filter((_,j)=>i!==j));box.append(del)
 }
}
$('importSig').onclick=()=>$('sigFile').click()
$('sigFile').onchange=async e=>{
 let f=e.target.files[0];if(!f)return
 e.target.value=''
 let im=new Image();im.src=URL.createObjectURL(f)
 try{
 await im.decode()
 if(!$('pad').open)return
 let c=document.createElement('canvas');c.width=ink.width;c.height=ink.height
 let s=Math.min(c.width/im.width,c.height/im.height),ctx=c.getContext('2d')
 ctx.drawImage(im,(c.width-im.width*s)/2,(c.height-im.height*s)/2,im.width*s,im.height*s)
 let pix=ctx.getImageData(0,0,c.width,c.height),d=pix.data
 for(let i=0;i<d.length;i+=4)d[i+3]*=Math.min(1,(255-Math.min(d[i],d[i+1],d[i+2]))/65)
 ctx.putImageData(pix,0,0);signatureImage=c;strokes=[];drawSignature()
 }catch{$('sigStatus').textContent='图片无法打开，请尝试 PNG 或 JPEG。'}finally{URL.revokeObjectURL(im.src)}
}
