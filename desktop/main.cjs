const {app,BrowserWindow,dialog,Menu}=require('electron')
const path=require('path')
app.whenReady().then(()=>{
 const win=new BrowserWindow({width:1240,height:850,minWidth:910,minHeight:620,icon:path.join(__dirname,'logo.png'),webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}})
 Menu.setApplicationMenu(null)
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
 win.webContents.on('will-navigate',e=>e.preventDefault())
 win.webContents.on('will-prevent-unload',e=>{
 if(dialog.showMessageBoxSync(win,{message:'关闭文档并放弃未保存的修改？',buttons:['继续编辑','放弃修改'],cancelId:0})===1)e.preventDefault()
 })
 win.loadFile(path.join(__dirname,'Simple PDF.html'))
})
app.on('window-all-closed',()=>app.quit())
