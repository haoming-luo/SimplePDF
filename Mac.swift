import Cocoa
import PDFKit
import WebKit
import UniformTypeIdentifiers

final class App: NSObject, NSToolbarDelegate, NSToolbarItemValidation, NSApplicationDelegate, NSWindowDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
 var win:NSWindow!
 var web:WKWebView!
 var data=Data()
 var dirty=false, ready=false, saving=false, importing=false, closing=false
 var pending=[URL]()
 var blocked=false,showing=false, isGrid=false, undoable=false, redoable=false, hasSide=true
 let tools=NSToolbar(identifier:"SimplePDF.toolbar")
 let modes=NSSegmentedControl(labels:["阅读","整理"],trackingMode:.selectOne,target:nil,action:nil)
 let entries:[String:(String,String)]=["home":("关闭文档","house"),"side":("切换侧栏","sidebar.left"),"find":("查找","magnifyingglass"),"undo":("撤销","arrow.uturn.backward"),"redo":("重做","arrow.uturn.forward"),"open":("添加文件","plus"),"split":("导出","square.and.arrow.up")]
 func toolbarDefaultItemIdentifiers(_ toolbar:NSToolbar)->[NSToolbarItem.Identifier]{
  return [.init("home"),.init("side"),.flexibleSpace,.init("modes"),.flexibleSpace,.init("find"),.init("undo"),.init("redo"),.space,.init("open"),.init("split")]
 }
 func toolbarAllowedItemIdentifiers(_ toolbar:NSToolbar)->[NSToolbarItem.Identifier]{toolbarDefaultItemIdentifiers(toolbar)}
 func toolbar(_ toolbar:NSToolbar,itemForItemIdentifier id:NSToolbarItem.Identifier,willBeInsertedIntoToolbar flag:Bool)->NSToolbarItem? {
  let item=NSToolbarItem(itemIdentifier:id)
  if id.rawValue=="modes" {
   modes.target=self;modes.action=#selector(switchMode(_:));modes.selectedSegment=isGrid ? 1:0
   modes.setWidth(64,forSegment:0);modes.setWidth(64,forSegment:1)
   item.label="视图";item.view=modes
  }else if let (name,symbol)=entries[id.rawValue]{
   item.label=name;item.toolTip=name;item.image=NSImage(systemSymbolName:symbol,accessibilityDescription:name)
   item.target=self;item.action=#selector(toolClicked(_:))
   if id.rawValue=="split" {
    item.visibilityPriority = .high
    let b=NSButton(title:"导出",target:self,action:#selector(exportCopy))
    b.bezelStyle = .rounded
    b.bezelColor = .systemRed
    b.image=NSImage(systemSymbolName:"square.and.arrow.up",accessibilityDescription:"导出")
    b.imagePosition = .imageLeading
    b.sizeToFit();item.view=b
   }
  }
  return item
 }
 @objc func exportCopy(){web.evaluateJavaScript("macAction('split')")}
 @objc func switchMode(_ sender:NSSegmentedControl){web.evaluateJavaScript(sender.selectedSegment==1 ? "macAction('grid')":"macAction('read')")}
 @objc func toolClicked(_ sender:NSToolbarItem){web.evaluateJavaScript("macAction('"+sender.itemIdentifier.rawValue+"')")}
 func validateToolbarItem(_ item:NSToolbarItem)->Bool{
  if blocked{return false}
  switch item.itemIdentifier.rawValue {
   case "undo":return undoable
   case "redo":return redoable
   case "find","side":return !isGrid
   default:return true
  }
 }
 func syncBar(_ info:[String:Any]){
  let name=info["name"] as? String ?? ""
  let visible = !name.isEmpty && (info["focus"] as? Bool) != true
  blocked=info["blocked"] as? Bool ?? false
  modes.isEnabled = !blocked
  isGrid=info["grid"] as? Bool ?? false;undoable=info["undo"] as? Bool ?? false;redoable=info["redo"] as? Bool ?? false
  win.title=name.isEmpty ? "Simple PDF":name
  win.subtitle=info["sub"] as? String ?? ""
  if visible != showing {
   showing=visible
   win.toolbar=visible ? tools:nil
   win.titleVisibility=visible ? .visible:.hidden
  }
  modes.selectedSegment=isGrid ? 1:0
  for item in tools.items where ["undo","redo"].contains(item.itemIdentifier.rawValue) {
   let k=item.itemIdentifier.rawValue
   let text=(k=="undo" ? "撤销":"重做")+(info[k+"Text"] as? String ?? "")
   item.toolTip=text
   NSApp.mainMenu?.item(withTitle:"编辑")?.submenu?.items.first(where:{($0.representedObject as? String)==k})?.title=text
  }
  (tools.items.first(where:{$0.itemIdentifier.rawValue=="split"})?.view as? NSButton)?.isEnabled = !blocked
  tools.validateVisibleItems()
 }
 #if DEBUG
 var testing:Bool {CommandLine.arguments.contains("--integration")}
 var checking:Bool {CommandLine.arguments.contains("--check")}
 #else
 let testing=false,checking=false
 #endif
 func application(_ application:NSApplication,open urls:[URL]){
  pending.append(contentsOf:urls.filter{$0.pathExtension.lowercased()=="pdf"})
  receiveFiles()
 }
 func receiveFiles(){
  guard ready,!pending.isEmpty,!importing else{return}
  let urls=pending
  pending=[];importing=true
  Task { @MainActor in
   defer {importing=false; receiveFiles()}
   do{
    _=try await web.callAsyncJavaScript("if(document.querySelector('dialog[open]')||!document.querySelector('#busy').hidden)throw Error('请完成当前操作后再打开文件');window.ownedImport=true;window.incoming=[];progress('打开 PDF…')",arguments:[:],in:nil,contentWorld:.page)
    for url in urls{
     let bytes=try Data(contentsOf:url,options:.mappedIfSafe)
     _=try await web.evaluateJavaScript("window.chunks=[];true")
     for base in stride(from:0,to:bytes.count,by:786432){
      let str=bytes[base..<min(base+786432,bytes.count)].base64EncodedString()
      _=try await web.callAsyncJavaScript("chunks.push(Uint8Array.from(atob(data),x=>x.charCodeAt(0)))",arguments:["data":str],in:nil,contentWorld:.page)
     }
     _=try await web.callAsyncJavaScript("incoming.push(new File(chunks,name,{type:'application/pdf'}));window.chunks=[]",arguments:["name":url.lastPathComponent],in:nil,contentWorld:.page)
    }
    _=try await web.callAsyncJavaScript("progress();await addFiles(window.incoming);window.incoming=[];window.ownedImport=false",arguments:[:],in:nil,contentWorld:.page)
   }catch{
    _=try? await web.evaluateJavaScript("window.chunks=[];window.incoming=[];if(window.ownedImport)progress();window.ownedImport=false")
    NSAlert(error:error).runModal()
   }
  }
 }
 func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,decisionHandler:@escaping (WKNavigationActionPolicy)->Void){
  let allowed=Bundle.main.url(forResource:"Simple PDF",withExtension:"html")?.standardizedFileURL
  decisionHandler(action.request.url?.standardizedFileURL == allowed ? .allow:.cancel)
 }
 func webView(_ view:WKWebView,didFinish navigation:WKNavigation!){
  ready=true;receiveFiles()
  if testing {
   let file=URL(fileURLWithPath:FileManager.default.currentDirectoryPath).appendingPathComponent("qa/long.pdf")
   pending=[file];receiveFiles()
   DispatchQueue.main.asyncAfter(deadline:.now()+4){
    view.evaluateJavaScript("JSON.stringify([document.querySelector('#status').innerText,document.querySelector('.sheet canvas')?.width,document.querySelectorAll('#rail .thumb img').length,document.querySelector('#toast').innerText])"){r,e in
     print(r as Any,e as Any,self.win.title,self.tools.visibleItems?.map{$0.itemIdentifier.rawValue} ?? [])
     self.exportCopy()
     view.takeSnapshot(with:nil){image,error in
      if let data=image?.tiffRepresentation,let png=NSBitmapImageRep(data:data)?.representation(using:.png,properties:[:]){try? png.write(to:URL(fileURLWithPath:FileManager.default.currentDirectoryPath).appendingPathComponent("qa/mac.png"))}
      DispatchQueue.main.asyncAfter(deadline:.now()+0.5){
       view.evaluateJavaScript("document.querySelector('#exportBox').open"){r,e in
        print("Export dialog:",r as Any)
        exit((r as? Bool)==true ? 0:1)
       }
      }
     }
    }
   }
  }
  if checking {
   view.callAsyncJavaScript("""
    let d=await PDFLib.PDFDocument.create()
    d.addPage([400,600]).drawText('Simple PDF')
    d.addPage([600,400])
    await addFiles([new File([await d.save()],'Example.pdf')])
    for(let i=0;i<40&&!document.querySelector('.sheet canvas');i++)await new Promise(r=>setTimeout(r,100))
    if(!document.querySelector('.sheet canvas')) throw Error('no page')
    actions.text();document.querySelector('#words').value='阅读测试';document.querySelector('#type').click()
    const out=await build(pages)
    if((await PDFLib.PDFDocument.load(out)).getPageCount()!==2)throw Error('export')
    await output(out,'selfcheck.pdf')
    return [document.querySelector('.sheet canvas').width,document.querySelectorAll('.mark').length,document.querySelectorAll('#rail .tile').length,out.length]
   """,arguments:[:],in:nil,in:.page){result in
    print(result);if case .failure=result{exit(3)};exit(0)
   }
  }
 }
 func applicationDidFinishLaunching(_ note:Notification){
  let menu=NSMenu()
  NSApp.mainMenu=menu
  for (name,items) in [
   ("Simple PDF",[("关于 Simple PDF","orderFrontStandardAboutPanel:",""),("隐藏 Simple PDF","hide:","h"),("退出 Simple PDF","terminate:","q")]),
   ("文件",[("打开或追加 PDF…","open","o"),("合并文件…","join",""),("导出…","split","s"),("打印…","print","p"),("关闭文档","home",""),("关闭窗口","performClose:","w")]),
   ("编辑",[("撤销","undo","z"),("重做","redo","Z"),("剪切","cut:","x"),("复制","copy:","c"),("粘贴","paste:","v"),("全选","all","a"),("查找","find","f")]),
   ("显示",[("阅读","read","1"),("整理页面","grid","2"),("显示或隐藏缩略图","side","3"),("放大","in","="),("缩小","out","-"),("适合页面","fit","0"),("专注阅读","focus","")]),
   ("标记",[("添加文字","text",""),("插入图片","image",""),("手写签名","sign",""),("画笔","pen",""),("高亮","highlight","")]),
   ("窗口",[("最小化","performMiniaturize:","m"),("缩放","performZoom:","")]),("帮助",[("Simple PDF 使用帮助","help","")])] {
   let sub=NSMenu(title:name)
   menu.addItem(withTitle:name,action:nil,keyEquivalent:"").submenu=sub
   for (title,key,shortcut) in items {
    let custom = !key.hasSuffix(":")
    let entry=sub.addItem(withTitle:title,action:custom ? #selector(command(_:)):Selector(key),keyEquivalent:shortcut)
    if custom {entry.target=self;entry.representedObject=key}
   }
  }
  let config=WKWebViewConfiguration()
  for channel in ["disk","state","open","toolbar"]{config.userContentController.addScriptMessageHandler(self,contentWorld:.page,name:channel)}
  let area=NSScreen.main!.visibleFrame
  win=NSWindow(contentRect:NSMakeRect(0,0,min(1240,area.width-50),min(850,area.height-58)),styleMask:[.titled,.closable,.miniaturizable,.resizable],backing:.buffered,defer:false)
  win.title="Simple PDF";win.titlebarSeparatorStyle = .none
  win.titleVisibility = .hidden
  win.toolbarStyle = .unified
  tools.delegate=self;tools.displayMode = .iconOnly;tools.centeredItemIdentifiers=[.init("modes")]
  win.collectionBehavior.insert(.fullScreenPrimary)
  win.minSize=NSSize(width:900,height:620)
  web=WKWebView(frame:win.contentView!.bounds,configuration:config)
  web.uiDelegate=self;web.navigationDelegate=self;web.allowsLinkPreview=false
  win.contentView=web
  let url=Bundle.main.url(forResource:"Simple PDF",withExtension:"html")!
  web.loadFileURL(url,allowingReadAccessTo:url.deletingLastPathComponent())
  win.delegate=self;win.center();win.makeKeyAndOrderFront(nil);NSApp.activate(ignoringOtherApps:true)
  if checking || testing{DispatchQueue.main.asyncAfter(deadline:.now()+25){exit(4)}}
 }
 @objc func command(_ sender:NSMenuItem){
  guard let k=sender.representedObject as? String else{return}
  web.evaluateJavaScript("macAction('"+k+"')")
 }
 func webView(_ webView:WKWebView,runOpenPanelWith parameters:WKOpenPanelParameters,initiatedByFrame frame:WKFrameInfo,completionHandler:@escaping ([URL]?)->Void){
  let panel=NSOpenPanel()
  panel.allowsMultipleSelection=parameters.allowsMultipleSelection
  panel.allowedContentTypes=parameters.allowsMultipleSelection ? [.pdf] : [.png,.jpeg,.tiff,.webP,.heic]
  panel.beginSheetModal(for:win){completionHandler($0 == .OK ? panel.urls:nil)}
 }
 func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage,replyHandler:@escaping (Any?,String?)->Void){
  guard message.frameInfo.isMainFrame else {replyHandler(nil,"无效请求");return}
  if message.name=="toolbar",let info=message.body as? [String:Any]{syncBar(info);replyHandler(true,nil);return}
  if message.name=="state" {dirty=message.body as? Bool ?? true;replyHandler(true,nil);return}
  if message.name=="open" {
   let panel=NSOpenPanel();panel.allowedContentTypes=[.pdf];panel.allowsMultipleSelection=true
   panel.beginSheetModal(for:win){res in
    if res == .OK {self.pending.append(contentsOf:panel.urls);self.receiveFiles()}
    replyHandler(res == .OK,nil)
   };return
  }
  guard let m=message.body as? [String:String] else {replyHandler(nil,"无效请求");return}
  if m["start"] != nil {data=Data();saving=true}
  if m["abort"] != nil {data=Data();saving=false;replyHandler(true,nil);return}
  if let part=m["part"],let bytes=Data(base64Encoded:part){data.append(bytes)}
  if m["print"] != nil {
   defer {data=Data();saving=false}
   guard let doc=PDFDocument(data:data),let op=doc.printOperation(for:NSPrintInfo.shared,scalingMode:.pageScaleDownToFit,autoRotate:true) else{replyHandler(nil,"无法创建打印任务");return}
   op.showsPrintPanel=true
   replyHandler(op.run(),nil);return
  }
  if checking,m["save"] != nil{
   print("Native export pages",PDFDocument(data:data)?.pageCount ?? 0)
   data=Data();saving=false;replyHandler(true,nil);return
  }
  guard let name=m["save"] else {replyHandler(true,nil);return}
  let panel=NSSavePanel();panel.nameFieldStringValue=name
  panel.allowedContentTypes=name.hasSuffix(".zip") ? [.zip] : [.pdf]
  panel.beginSheetModal(for:win){res in
   defer {self.data=Data();self.saving=false}
   guard res == .OK,let url=panel.url else {replyHandler(false,nil);return}
   do {try self.data.write(to:url,options:.atomic);replyHandler(true,nil)}
   catch {replyHandler(nil,error.localizedDescription)}
  }
 }
 func canClose()->Bool {
  if closing{return true}
  if saving||importing{return false}
  if !dirty{return true}
  let a=NSAlert();a.messageText="关闭当前文档？";a.informativeText="未导出的改动将丢失。"
  a.addButton(withTitle:"继续编辑");a.addButton(withTitle:"放弃改动")
  closing=a.runModal() == .alertSecondButtonReturn
  return closing
 }
 func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool {true}
 func applicationShouldTerminate(_ sender:NSApplication)->NSApplication.TerminateReply {canClose() ? .terminateNow : .terminateCancel}
 func windowShouldClose(_ sender:NSWindow)->Bool {canClose()}
}
let app=NSApplication.shared
let delegate=App()
app.delegate=delegate
app.setActivationPolicy(.regular)
app.run()
