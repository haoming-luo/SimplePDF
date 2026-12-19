const {app,BrowserWindow,dialog,Menu,ipcMain}=require('electron')
const path=require('path')
app.whenReady().then(()=>{
 const launch=process.argv.slice(1).filter(arg=>path.isAbsolute(arg)&&/\.pdf$/i.test(arg))
 const win=new BrowserWindow({width:1240,height:850,minWidth:910,minHeight:620,icon:path.join(__dirname,'logo.png'),webPreferences:{additionalArguments:launch.length?['--yeflo-open']:[],preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
 const fs=require('fs'),history=path.join(app.getPath('userData'),'recent.json')
 let files=[]
 ipcMain.handle('launch',async e=>{
  if(e.senderFrame!==win.webContents.mainFrame)return []
  return Promise.all(launch.splice(0).map(async file=>({name:path.basename(file),path:file,bytes:await fs.promises.readFile(file)})))
 })
 ipcMain.handle('check-update',async e=>{
  if(e.senderFrame!==win.webContents.mainFrame)return
  const version=app.getVersion()
  let message='暂时无法检查更新',offer=true
  try{
   const res=await fetch('https://api.github.com/repos/haoming-luo/Yeflo/releases/latest',{signal:AbortSignal.timeout(12000)})
   const tag=(await res.json()).tag_name
   if(!res.ok||!/^v\d+\.\d+\.\d+$/.test(tag))throw Error()
   offer=tag.slice(1).localeCompare(version,'en',{numeric:true})>0
   message=offer?'有新版本 Yeflo '+tag:'没有可用更新'
  }catch{}
  const result=await dialog.showMessageBox(win,{message,detail:'当前版本 '+version,buttons:offer?['前往 GitHub','取消']:['好'],cancelId:offer?1:0})
  if(offer&&result.response===0)await require('electron').shell.openExternal('https://github.com/haoming-luo/Yeflo/releases/latest')
 })
 try{files=JSON.parse(fs.readFileSync(history,'utf8')).filter(f=>typeof f==='string'&&/\.pdf$/i.test(f)).slice(0,10)}catch{}
 ipcMain.handle('recent',async(e,input)=>{
 if(e.senderFrame!==win.webContents.mainFrame)throw Error('Invalid frame')
 if(Number.isInteger(input.open)){
 const file=files[input.open],bytes=await fs.promises.readFile(file)
 return {bytes,path:file,name:path.basename(file),size:bytes.length}
 }
 if(input.path&&/\.pdf$/i.test(input.path))files=[input.path,...files.filter(f=>f!==input.path)].slice(0,10)
 if(Number.isInteger(input.remove)&&input.remove>=0)files.splice(input.remove,1)
 if(input.path||input.remove!=null)fs.writeFileSync(history,JSON.stringify(files),{mode:0o600})
 return files.map(f=>({name:path.basename(f),folder:path.basename(path.dirname(f))}))
 })
 Menu.setApplicationMenu(null)
 win.webContents.on('before-input-event',(event,key)=>{
  if(key.type!=='keyDown'||key.control||key.alt||key.meta||key.shift)return
  if(key.key==='F11'||(key.key==='Escape'&&win.isFullScreen())){
   event.preventDefault()
   if(!key.isAutoRepeat)win.setFullScreen(!win.isFullScreen())
  }
 })
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.webContents.on('will-prevent-unload',e=>{
 if(dialog.showMessageBoxSync(win,{message:'关闭文档并放弃未保存的修改？',buttons:['继续编辑','放弃修改'],cancelId:0})===1)e.preventDefault()
 })
 win.loadFile(path.join(__dirname,'Yeflo.html'))
})
app.on('window-all-closed',()=>app.quit())
