self.onmessage=async({data:{width,height,pixels}})=>{
 try{
 const mod=await TesseractCore()
 for(const [lang,b64] of Object.entries(LANGDATA)){
 const raw=atob(b64),buf=new Uint8Array(raw.length)
 for(let i=0;i<buf.length;i++)buf[i]=raw.charCodeAt(i)
 mod.FS.writeFile('/'+lang+'.traineddata',buf)
 }
 const api=new mod.TessBaseAPI()
 if(api.Init('/','chi_sim',1)!==0)throw Error('OCR initialization failed')
 api.SetPageSegMode(6)
 const ptr=mod._malloc(width*height)
 for(let i=0;i<width*height;i++)mod.HEAPU8[ptr+i]=(pixels[4*i]*77+pixels[4*i+1]*150+pixels[4*i+2]*29)>>8
 api.SetImage(ptr,width,height,1,width)
 api.SetSourceResolution(220)
 api.Recognize(null)
 let initial=api.GetUTF8Text()
 if((initial.match(/[a-zA-Z]/g)||[]).length>(initial.match(/\p{Script=Han}/gu)||[]).length){
 api.End()
 if(api.Init('/','eng+chi_sim',1)!==0)throw Error('English OCR initialization failed')
 api.SetPageSegMode(3);api.SetImage(ptr,width,height,1,width);api.SetSourceResolution(220);api.Recognize(null)
 }
 let rows=[],lineKey='',lastRight=0
 for(let line of api.GetTSVText(0).split('\n')){
 const cols=line.split('\t')
 if(cols[0]==='4'){
 const [x,y,w,h]=cols.slice(6,10).map(Number)
 lineKey=cols.slice(1,5).join(':')
 lastRight=0
 continue
 }
 if(cols[0]!=='5'||!cols[11]?.trim()||lineKey!==cols.slice(1,5).join(':'))continue
 const [x,y,w,h]=cols.slice(6,10).map(Number)
 let word=cols[11].trim()
 // A line of OCR often runs across several cells. Preserve wide gutters.
 if(!lastRight||x-lastRight>Math.max(8,1.2*h)){
  rows.push({x:x/width,y:y/height,w:w/width,h:h/height,text:''})
 }
 let row=rows.at(-1)
 lastRight=x+w
 let bottom=Math.max(row.y+row.h,(y+h)/height)
 row.y=Math.min(row.y,y/height);row.h=bottom-row.y
 row.w=Math.max(row.w,(x+w)/width-row.x)
 if(row.text&&/[a-z0-9]$/i.test(row.text)&&/^[a-z0-9]/i.test(word))row.text+=' '
 row.text+=word
 }
 self.postMessage({rows:rows.filter(r=>r.text&&r.w&&r.h)})
 }catch(e){self.postMessage({error:String(e)})}
}
