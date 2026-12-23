from pathlib import Path
import json,base64,mimetypes,shutil
src=Path('web'); out=Path('dist/server'); out.mkdir(parents=True,exist_ok=True)
assets={}
types={'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'}
for f in src.iterdir():
 if not f.is_file(): continue
 binary=f.suffix=='.png'
 assets['/'+f.name]={'type':types[f.suffix],'binary':binary,'body':base64.b64encode(f.read_bytes()).decode() if binary else f.read_text()}
handler=Path('worker/handler.js').read_text()
(out/'index.js').write_text(handler+'\nconst assets='+json.dumps(assets,ensure_ascii=False,separators=(',',':'))+';\nexport default makeHandler(assets);\n')

