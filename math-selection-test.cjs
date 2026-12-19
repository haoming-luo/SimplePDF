const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:1400,height:990}})
  await p.goto('file://'+process.cwd()+'/dist/Yeflo.html')
  const cases=await p.evaluate(async()=>{
   const pdf=await PDFLib.PDFDocument.create(),page=pdf.addPage([600,740])
   const cases=[]
   for(const x of [35,320])for(const [index,op] of ['>','<','=','+'].entries()){
    const y=660-130*index,size=10+index*2
    const math='P '+op+' '+(index+2)
    // Draw the equation before the surrounding prose in the PDF stream.
    page.drawText(math,{x:x+80,y,size})
    page.drawText('Start here',{x,y:y+size*1.5,size})
    page.drawText('value',{x,y,size})
    page.drawText('ends.',{x:x+150,y,size})
    cases.push({x,y:740-y,size,math})
   }
   await addFiles([new File([await pdf.save()],'equations.pdf')])
   return cases
  })
  await p.waitForSelector('.txt span')
  const box=await p.locator('.sheet').first().boundingBox(),k=box.width/600
  for(const {x,y,size,math} of cases)for(const reverse of [false,true]){
   const pts=[[box.x+x*k,box.y+(y-size*1.9)*k],[box.x+(x+150+size*2.6)*k,box.y+(y-size*.4)*k]]
   if(reverse)pts.reverse()
   await p.mouse.move(...pts[0]);await p.mouse.down();await p.mouse.move(...pts[1],{steps:6});await p.mouse.up()
   const actual=await p.evaluate(()=>paragraphText(selectedLines()))
   assert.equal(actual,'Start here value '+math+' ends.')
  }
  console.log('PASS',cases.length*2)
 }finally{await browser.close()}
})()
