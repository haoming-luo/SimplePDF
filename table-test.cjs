const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1180,height:920}})
 require('node:fs').mkdirSync('qa',{recursive:true})
 p.setDefaultTimeout(6000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 p.on('console',m=>{if(m.type()==='warning')console.log(m.text().slice(0,160))})
 await p.goto('file://'+process.cwd()+'/dist/Yeflo.html')
 const ev=f=>p.evaluate(f)
 await ev(async()=>{
  let pdf=await PDFLib.PDFDocument.create()
  for(let i=0;i<5;i++){
   let pg=pdf.addPage([600,700])
   let left=65,top=i===0?190:645
   function line(x,y,X,Y){pg.drawLine({start:{x,y},end:{x:X,y:Y},thickness:.8})}
   if(i<3){
    for(let j=0;j<=3;j++)line(left+j*150,top-(i===2&&j===2?40:0),left+j*150,top-160)
    for(let j=0;j<=4;j++)line(left+(i===2&&j===2?150:0),top-j*40,left+450,top-j*40)
   }else if(i===3)for(let j of [0,1,4])line(left,top-j*40,left+450,top-j*40)
   let rows=[['Alloy','Temp (C)','Value'],['P91','550','0.00321'],['P92','600',''],['316H','650','145']]
   if(i===1)rows[1]=['P95','200','-0.00321']
   if(i===2){rows[0][2]='';rows[2][0]='';rows[1][1]='first line'}
   rows.forEach((row,r)=>row.forEach((str,c)=>{if(str)pg.drawText(str,{x:left+c*150+10,y:top-r*40-24,size:12})}))
   if(i===2)pg.drawText('next line',{x:left+160,y:top-78,size:12})
  }
  let test=pdf.addPage([600,700])
  for(let x of [50,185,540])test.drawLine({start:{x,y:620},end:{x,y:400}})
  for(let y of [620,400])test.drawLine({start:{x:50,y},end:{x:540,y}})
  for(let i=0;i<6;i++){
   if(i===3)test.drawText('LABEL',{x:110,y:590-i*30,size:14})
   test.drawText('Body line '+i,{x:200,y:590-i*30,size:14})
  }
  await addFiles([new File([await pdf.save()],'Alloy.pdf')])
 })
 const wait=async i=>{await p.evaluate(i=>goto(i),i);await p.waitForFunction(i=>reader.children[i].done,null===i?0:i);await p.waitForTimeout(240)}
 const tables=()=>ev(()=>liveTables.analyze(reader.children[at]).tables.map(t=>({kind:t.kind,rows:tableTransfer.slice(t).map(r=>r.map(c=>c?.text)),xs:t.xs,ys:t.ys})))
 await wait(0)
 assert(await ev(()=>!!reader.firstChild.querySelector('.txt').tableRules?.hs.length),'vector rules')
 const span=s=>p.locator('.sheet:first-child .txt span').filter({hasText:s}).first()
 let a=await span('P91').boundingBox(),z=await span('600').boundingBox()
 await p.mouse.move(a.x+2,a.y+5)
 await p.waitForSelector('#tableHandle')
 await p.waitForTimeout(300)
 assert(await ev(()=>[...document.images].filter(i=>i.src.includes('LOGO_DATA')).length===0))
 await p.screenshot({path:'qa/table-start.png'})
 await p.mouse.down();await p.mouse.move(z.x+5,z.y+4,{steps:14});await p.mouse.up()
 await p.waitForSelector('#tableBar')
 const clipboard=()=>ev(()=>{
  const e=new ClipboardEvent('copy',{clipboardData:new DataTransfer(),bubbles:true,cancelable:true})
  reader.dispatchEvent(e)
  return {plain:e.clipboardData.getData('text/plain'),html:e.clipboardData.getData('text/html')}
 })
 let d=await clipboard()
 assert.equal(d.plain,'P91\t550\nP92\t600')
 await p.click('#tableAll')
 await p.waitForSelector('#tableMore')
 await p.click('#tableMore')
 await p.waitForSelector('#tablePreview[open]')
 assert.equal(await p.locator('#tableResult tr').count(),7)
 await p.waitForTimeout(300)
 await p.screenshot({path:'qa/table-more.png'})
 const edited=p.locator('#tableResult td').first()
 await edited.click()
 await p.click('#tableJoin')
 assert.equal(await p.locator('#tableResult tr:first-child td').count(),2)
 await p.click('#tableUndo')
 await edited.click()
 await p.click('#tableJoinRow')
 assert.equal(await p.locator('#tableResult tr').count(),6)
 await p.click('#tableUndo')
 await edited.click()
 await p.click('#tableSplit')
 assert.equal(await p.locator('#tableResult tr:first-child td').count(),4)
 await p.click('#tableUndo')
 await edited.fill('Material')
 await p.click('#tableConfirm')
 await p.waitForSelector('#tablePreview[open]',{state:'hidden'})
 await p.evaluate(()=>{const div=document.createElement('div');div.contentEditable='true';div.id='qaPaste';document.body.prepend(div);div.focus()})
 await p.keyboard.press((process.platform==='darwin'?'Meta':'Control')+'+v')
 await p.waitForTimeout(180)
 assert.equal(await p.locator('#qaPaste tr').count(),7)
 assert.equal(await p.locator('#qaPaste td').first().textContent(),'Material')
 await p.evaluate(()=>document.getElementById('qaPaste').remove())
 await p.keyboard.press('Escape');await p.keyboard.press('Escape')
 await wait(2)
 await ev(()=>{let sheet=reader.children[2];liveTables.select({sheet,t:liveTables.analyze(sheet).tables[0]})})
 d=await clipboard()
 assert(d.html.includes('rowspan="2"')&&d.html.includes('colspan="2"'))
 assert.match(d.plain,/first line next line/)
 for(let i of [3,4]){
  await wait(i)
  let ts=await tables()
  assert.equal(ts[0].rows.length,4)
  assert.equal(ts[0].rows[1][2],'0.00321')
 }
 await wait(5)
 const lines=p.locator('.sheet:nth-child(6) .txt span').filter({hasText:'Body'})
 a=await lines.first().boundingBox();z=await lines.last().boundingBox()
 await p.mouse.move(a.x+1,a.y+5);await p.mouse.down()
 await p.mouse.move(z.x+z.width-1,z.y+6,{steps:20});await p.mouse.up()
 let cellText=(await clipboard()).plain
 assert(!cellText.includes('LABEL'))
 assert.equal(cellText.match(/Body/g).length,6)
 await p.mouse.click(a.x+1,a.y+5)
 await p.mouse.click(a.x+2,a.y+5,{button:'right'})
 await p.getByRole('button',{name:'框选表格…'}).click()
 await p.mouse.move(a.x-3,a.y-2);await p.mouse.down()
 await p.mouse.move(z.x+z.width+5,z.y+18,{steps:15});await p.mouse.up()
 assert.equal((await clipboard()).plain,cellText.replace(/\n/g,' '))
 await ev(()=>{
  const make=(last,first)=>{
   const xs=[0,100,300],ys=[0,40,80]
   const t=tableGeometry.fill({xs,ys,openStart:first,openEnd:last},[])
   t.map[0][0].text=first?'':'P91'
   t.map[0][1].text=first?'性能':'温度'
   t.map[1][0].text=last?'':'P92'
   t.map[1][1].text=last?'材料':'123'
   return t
  }
  const rows=tableTransfer.join([make(true,false),make(false,true)])
  if(rows.length!==3||rows[1][1].text!=='材料性能')throw Error('Split row')
  const fragment=tableTransfer.formats([[{text:'<a>&B',rs:1,cs:1}]],[100])
  if(!fragment.html.includes('&lt;a&gt;&amp;B'))throw Error('Unescaped cell')
 })
 assert.deepEqual(errors,[])
 console.log('PASS')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
