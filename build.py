from pathlib import Path as P
import base64,json
def read(f):return P(f).read_text()

import html
root=P('vendor')
s='<template>'+html.escape('\n'.join(f+'\n'+read(root/f) for f in ['pdf-lib/LICENSE.md','pdfjs-dist/LICENSE','jszip/LICENSE.markdown'])+'\nPDF.js modified for inline offline loading.')+'</template>'
for f in ['pdf-lib.min.js','jszip.min.js']:
 s+='<script>'+read('vendor/'+f).replace('</script','<\\/script')+'\n</script>'
for lib in ['pdf.min.mjs','pdf.worker.min.mjs']:
 code=read('vendor/'+lib).rsplit('export{',1)[0].replace('import.meta.url','location.href').replace('</script','<\\/script')
 s+='<script>(()=>{\n'+code+'\n})();</script>'
resources=[p for sub in ['cmaps','standard_fonts','wasm'] for p in (root/'pdfjs-dist'/sub).iterdir() if p.is_file()]
s+='<template>'+html.escape('\n'.join(read(p) for p in resources if p.name.startswith('LICENSE')))+'</template>'
s+='<script>const packed='+json.dumps({p.name:base64.b64encode(p.read_bytes()).decode() for p in resources if p.suffix in ['.bcmap','.ttf','.pfb','.wasm']})+';class LocalPDFData{async fetch({filename}){if(!Object.hasOwn(packed,filename))throw Error("Missing PDF resource");return Uint8Array.from(atob(packed[filename]),ch=>ch.charCodeAt(0))}}</script>'
s+='<script>const pdfjs=globalThis.pdfjsLib;\n'
s+='\n'.join(read(f+'.js') for f in ['icons','reader','move','engine','forms','marks','outline','gesture','links','ink','favorites','placement','peek','workbench','mac'])+'\n</script>'
P('dist').mkdir(exist_ok=True)
page=read('layout.html').replace('LOGO_DATA',base64.b64encode(P('logo.png').read_bytes()).decode()).replace('/*styles*/',read('style.css')).replace('<!--art-->',read('paper.svg')).replace('<!--bundle-->',s)
for d in ['dist','dist/Simple PDF.app/Contents/Resources']:
 if P(d).exists():P(d+'/Simple PDF.html').write_text(page.replace('LOGO_DATA',base64.b64encode(P('logo.png').read_bytes()).decode()))

