const json = (body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const LIMIT=2_500_000;
const recent=new Map();
async function identify(request,env,health=false){
 if(request.method!=='POST')return json({error:'method'},405);
 if(!env.PLANTNET_API_KEY)return json({error:'not_configured'},503);
 const u=new URL(request.url),origin=request.headers.get('Origin');
 if((origin&&origin!==u.origin)||request.headers.get('Sec-Fetch-Site')==='cross-site')return json({error:'origin'},403);
 if(!request.headers.get('Content-Type')?.toLowerCase().startsWith('image/jpeg'))return json({error:'format'},415);
 const size=Number(request.headers.get('Content-Length')||0);if(size>LIMIT)return json({error:'size'},413);
 // Lightweight rolling protection in each worker isolate. Provider additionally enforces 500/day.
 const now=Date.now(),ip=request.headers.get('CF-Connecting-IP')||'unknown';for(const [id,v] of recent)if(now-v.start>60000)recent.delete(id);
 let v=recent.get(ip);if(v&&v.count>=12)return json({error:'throttle'},429);
 const reader=request.body?.getReader();if(!reader)return json({error:'empty'},400);
 let n=0,parts=[];try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>LIMIT){await reader.cancel();return json({error:'size'},413)}parts.push(value)}}catch{return json({error:'invalid'},400)}
 if(n<100)return json({error:'empty'},400);
 const blob=new Blob(parts,{type:'image/jpeg'}),sig=new Uint8Array(await blob.slice(0,3).arrayBuffer());if(sig[0]!==255||sig[1]!==216||sig[2]!==255)return json({error:'format'},415);
 if(v)v.count++;else recent.set(ip,{count:1,start:now});if(recent.size>5000)recent.clear();
 const form=new FormData();form.append('images',blob,'plant.jpg');form.append('organs','auto');
 const endpoint=new URL(health?'https://my-api.plantnet.org/v2/diseases/identify':'https://my-api.plantnet.org/v2/identify/all');endpoint.searchParams.set('lang',u.searchParams.get('lang')==='en'?'en':'el');endpoint.searchParams.set('api-key',env.PLANTNET_API_KEY);
 let response;try{response=await fetch(endpoint,{method:'POST',body:form,signal:AbortSignal.timeout(25000)})}catch{return json({error:'upstream_unavailable'},503)}
 if(response.status===429)return json({error:'daily_limit'},429);
 if(response.status===404)return json({error:'not_plant'},404);
 if(!response.ok)return json({error:'upstream_unavailable'},503);
 let data;try{data=await response.json()}catch{return json({error:'upstream_unavailable'},503)}
 if(health){const results=(data.results||[]).slice(0,5).map(x=>({code:String(x.name||''),label:String(x.description||x.label||x.name||''),score:Number(x.score)})).filter(x=>x.label&&Number.isFinite(x.score));return results.length?json({results}):json({results:[]});}
 const results=(data.results||[]).slice(0,5).map(x=>({label:x.species?.scientificNameWithoutAuthor||x.species?.scientificName||'',genus:x.species?.genus?.scientificNameWithoutAuthor||'',family:x.species?.family?.scientificNameWithoutAuthor||'',commonNames:(x.species?.commonNames||[]).slice(0,4),score:Number(x.score),source:'plantnet'})).filter(x=>x.label&&Number.isFinite(x.score));
 return results.length?json({results}):json({error:'not_plant'},404);
}
export function makeHandler(assets){return {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path==='/api/identify')return identify(request,env);
 if(path==='/api/health')return identify(request,env,true);
 if(request.method!=='GET'&&request.method!=='HEAD')return new Response('Method not allowed',{status:405});
 const asset=assets[path==='/'?'/index.html':path];if(!asset)return new Response('Not found',{status:404});
 const body=asset.binary?Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)):asset.body;
 return new Response(request.method==='HEAD'?null:body,{headers:{'Content-Type':asset.type,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
}}}
