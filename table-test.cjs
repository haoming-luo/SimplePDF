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
 for(const cols of [2,3,4]){
  const shape=await p.evaluate(cols=>{
   const canvas=document.createElement('canvas')
   canvas.width=1000;canvas.height=540
   const ctx=canvas.getContext('2d'),words=[],hs=[],vs=[]
   ctx.font='16px Arial'
   for(const p of [30,70,270]){
    hs.push({p,a:80,b:920});ctx.fillRect(80,p,840,1)
   }
   for(let i=0;i<cols;i++){
    const x=80+840*(i+.5)/cols
    if(i&&cols!==3){
     const p=80+840*i/cols
     vs.push({p,a:30,b:270});ctx.fillRect(p,30,1,240)
    }
    for(const y of [50,110,175,240]){
     const text=y===50?'Title':'x = a/b'
     words.push({text,x:x-26,r:x+26,y,h:16})
     ctx.fillText(text,x-26,y+5)
     if(y>50)hs.push({p:y,a:x+4,b:x+24})
    }
   }
   const t=tableGeometry.detect(canvas,words,{hs,vs})[0]
   return [t.rows,t.cols,t.cells.filter(c=>c.formula).length]
  },cols)
  assert.deepEqual(shape,[4,cols,3*cols])
 }
 for(const text of ['高温材料的有限元素分析与热传导研究','高溫材料的有限元素分析與熱傳導研究']){
  const result=await p.evaluate(async text=>{
   const canvas=document.createElement('canvas')
   canvas.width=1500;canvas.height=300
   const ctx=canvas.getContext('2d')
   ctx.fillStyle='white';ctx.fillRect(0,0,1500,300)
   ctx.font='44px Arial';ctx.fillStyle='black';ctx.fillText(text,35,150)
   return (await offlineOCR(canvas)).map(r=>r.text).join('')
  },text)
  assert.equal(result,text)
 }
 await ev(async()=>{
  let calls=0,finish
  window.yefloUpdate=()=>new Promise(resolve=>{calls++;finish=resolve})
  const button=$('checkUpdate')
  button.click();button.click()
  if(calls!==1||!button.disabled||getComputedStyle(button,'::before').animationName!=='yefloChecking')throw Error('update busy')
  finish();await Promise.resolve()
  if(button.disabled)throw Error('update reset')
  delete window.yefloUpdate
  const t=tableGeometry.fill({xs:[0,20,40],ys:[0,20,40],joinY:(r,c)=>c===0},[])
  liveTables.preview({t,range:tableTransfer.range(t)})
  const cell=()=>$('tableResult').rows[0].cells[0]
  cell().focus();$('tableSplit').click()
  if(cell().rowSpan!==1)throw Error('split merged')
  cell().focus();$('tableJoinRow').click()
  if(cell().rowSpan!==2)throw Error('restore merged')
  $('tableUndo').click()
  if(cell().rowSpan!==1)throw Error('undo merged')
  $('tablePreview').close()
 })
 // Vary density, slope and row height independently of uploaded samples.
 for(const [cols,rows,angle] of [[3,4,.012],[6,17,-.015],[10,13,.006],[9,3,0]]){
  const shape=await p.evaluate(({cols,rows,angle})=>{
   const c=document.createElement('canvas')
   c.width=1200;c.height=1600
   const ctx=c.getContext('2d')
   ctx.translate(600,800);ctx.rotate(angle);ctx.translate(-600,-800)
   ctx.lineWidth=1.6
   let y=140
   for(let r=0;r<rows;r++){
    let h=60+20*(r%3)
    for(let j=0;j<cols;j++){
     ctx.strokeRect(130+900*j/cols,y,900/cols,h)
     ctx.fillText('row '+r,141+900*j/cols,y+24)
    }
    ctx.clearRect(555,y-2,55,4)
    y+=h
   }
   return tableGeometry.scanGrids(c).map(g=>tableGeometry.fill(g,[]).cells.length)
  },{cols,rows,angle})
  assert.deepEqual(shape,[cols*rows])
 }
 for(const angle of [.008,-.014]){
  const result=await p.evaluate(angle=>{
   const c=document.createElement('canvas')
   c.width=1200;c.height=1600
   const ctx=c.getContext('2d')
   ctx.translate(600,800);ctx.rotate(angle);ctx.translate(-600,-800)
   ctx.lineWidth=1.5
   ctx.strokeRect(142,120,916,1400)
   for(const [y,cols,rows,h] of [[280,6,3,100],[900,4,5,32]]){
    for(let r=0;r<rows;r++){
     for(let j=0;j<cols;j++){
      const span=r!==rows-1?1:cols===6?(j===0?2:4):j===2?2:1
      ctx.strokeRect(150+900*j/cols,y+r*h,900*span/cols,h)
      j+=span-1
     }
    }
   }
   return tableGeometry.scanGrids(c).map(g=>tableTransfer.slice(tableGeometry.fill(g,[])).map(row=>row.filter(Boolean).map(c=>c.cs)))
  },angle)
  assert.deepEqual(result,[[[1,1,1,1,1,1],[1,1,1,1,1,1],[2,4]],[[1,1,1,1],[1,1,1,1],[1,1,1,1],[1,1,1,1],[1,1,2]]])
 }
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
