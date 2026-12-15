const {app,BrowserWindow,dialog,Menu,ipcMain}=require('electron')
const path=require('path')
app.whenReady().then(()=>{
 const win=new BrowserWindow({width:1240,height:850,minWidth:910,minHeight:620,icon:path.join(__dirname,'logo.png'),webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}})
 const fs=require('fs'),history=path.join(app.getPath('userData'),'recent.json')
 let files=[]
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
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.webContents.on('will-prevent-unload',e=>{
 if(dialog.showMessageBoxSync(win,{message:'关闭文档并放弃未保存的修改？',buttons:['继续编辑','放弃修改'],cancelId:0})===1)e.preventDefault()
 })
 win.loadFile(path.join(__dirname,'Simple PDF.html'))
})
app.on('window-all-closed',()=>app.quit())
