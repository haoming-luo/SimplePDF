const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1050,height:700}})
 p.setDefaultTimeout(3500)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.goto('file://'+process.cwd()+'/dist/Simple PDF.html')
 await p.evaluate(async()=>{
 for(let name of ['A.pdf','B.pdf']){
 let d=await PDFLib.PDFDocument.create()
 for(let i=0;i<3;i++)d.addPage().drawText('word word')
 await addFiles([new File([await d.save()],name)])
 }
 })
 await p.click('#tabs>div:first-child',{button:'middle'})
 assert.deepEqual(await p.evaluate(()=>[docs.length,changed,docs[0].name]),[1,false,'B.pdf'])
 await p.keyboard.press('Meta+f')
 await p.fill('#query','word')
 await p.waitForSelector('.searchMark')
 await p.click('[data-do=nextHit]')
 assert(await p.isVisible('#query'))
 await p.keyboard.press('Meta+f')
 assert(await p.evaluate(()=>document.activeElement===$('query')))
 await p.keyboard.press('Escape')


 await p.mouse.move(1040,300)

 assert(await p.evaluate(()=>reader.classList.contains('nearBar')))
 await p.waitForTimeout(550)
 assert(!await p.evaluate(()=>reader.classList.contains('nearBar')))
 let sideBox=await p.locator('#rail').boundingBox()
 await p.mouse.move(sideBox.x+sideBox.width-20,sideBox.y+110)
 assert(await p.evaluate(()=>rail.classList.contains('nearBar')))
 await p.mouse.down();await p.mouse.up()
 assert(!await p.evaluate(()=>rail.classList.contains('nearBar')))
 await p.mouse.move(500,300)
 assert(!await p.evaluate(()=>reader.classList.contains('nearBar')))
 for(let deltaY of [1000,-1000]){
 await p.evaluate(d=>{for(let i=0;i<50;i++)reader.dispatchEvent(new WheelEvent('wheel',{deltaY:d,metaKey:true,clientX:500,clientY:450}))},deltaY)
 await p.waitForTimeout(400)
 const z=await p.evaluate(()=>scale)
 console.log('zoom',z)
 assert(Math.abs(z-(deltaY>0?.4:4))<.005)
 }
 await p.evaluate(()=>actions.rotate())
 assert(await p.evaluate(()=>changed))
 await p.keyboard.press('Meta+w')
 assert(await p.isVisible('#message'))
 await p.keyboard.press('Escape')
 await p.evaluate(()=>actions.undo())
 assert(!await p.evaluate(()=>changed))
 await p.keyboard.press('Meta+w')
 assert(await p.isVisible('#home'))
 assert.deepEqual(errors,[])
 console.log('PASS')
 }finally{await b.close()}
})()
