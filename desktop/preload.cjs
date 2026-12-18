const {contextBridge,webUtils,ipcRenderer}=require('electron')
let paths=[]
if(process.argv.includes('--yeflo-open'))contextBridge.exposeInMainWorld('yefloLaunch',async()=>{
 const files=await ipcRenderer.invoke('launch')
 paths=files.map(f=>({path:f.path,name:f.name,size:f.bytes.length}))
 return files.map(({name,bytes})=>({name,bytes}))
})
contextBridge.exposeInMainWorld('yefloUpdate',()=>ipcRenderer.invoke('check-update'))
function track(files){
 paths=Array.from(files||[],file=>({name:file.name,size:file.size,path:webUtils.getPathForFile(file)}))
}
window.addEventListener('drop',e=>track(e.dataTransfer.files),true)
window.addEventListener('change',e=>{if(e.target.id==='files')track(e.target.files)},true)
contextBridge.exposeInMainWorld('recentFiles',{postMessage:async input=>{
 if(input.remember){
 const i=paths.findIndex(f=>f.name===input.remember&&f.size===input.size)
 return ipcRenderer.invoke('recent',{path:i<0?'':paths.splice(i,1)[0].path})
 }
 const result=await ipcRenderer.invoke('recent',input)
 if(result.bytes){
 paths=[result]
 window.dispatchEvent(new CustomEvent('recent-open',{detail:new File([result.bytes],result.name,{type:'application/pdf'})}))
 }
 return result
}})
