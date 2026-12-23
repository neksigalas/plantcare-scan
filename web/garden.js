// Pl@ntNet MobileNetV4-Conv-S, Apache-2.0. All images remain on device.
const BASE='https://huggingface.co/PlantNet/mobilenetv4-conv-s-plantclef2024/resolve/main';
const ORT='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
let labels, session, runtime, init;
async function modelBytes(progress){
  const request=new Request(BASE+'/onnx/model.onnx');
  let cache;try{cache=await caches.open('plantcare-plantnet-model-v1');const hit=await cache.match(request);if(hit){progress(100);return hit.arrayBuffer()}}catch{}
  const response=await fetch(request);if(!response.ok)throw Error('PlantNet model download '+response.status);
  const total=Number(response.headers.get('content-length'))||49942990;
  if(!response.body){const bytes=await response.arrayBuffer();progress(100);try{await cache?.put(request,new Response(bytes))}catch{}return bytes;}
  const reader=response.body.getReader(), chunks=[];let loaded=0;while(true){const {done,value}=await reader.read();if(done)break;chunks.push(value);loaded+=value.byteLength;progress(Math.min(99,100*loaded/total));}
  const bytes=new Uint8Array(loaded);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength}if(loaded!==49942990)throw Error('Incomplete PlantNet weights');
  try{await cache?.put(request,new Response(bytes))}catch{}progress(100);return bytes.buffer;
}
async function load(progress){if(session)return session;if(!init)init=(async()=>{runtime=await import(ORT+'ort.wasm.min.mjs');runtime.env.wasm.numThreads=1;runtime.env.wasm.wasmPaths=ORT;labels=await (await fetch('./plantnet-labels.json')).json();if(labels.length!==7806)throw Error('Invalid PlantNet labels');const bytes=await modelBytes(progress);return runtime.InferenceSession.create(bytes,{executionProviders:['wasm'],graphOptimizationLevel:'all'});})().then(s=>session=s).catch(e=>{init=null;throw e;});return init}
function pixels(im,crop){const c=document.createElement('canvas');c.width=c.height=512;const cx=c.getContext('2d',{willReadFrequently:true});cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality='high';const [x,y,w,h]=crop;cx.drawImage(im,im.width*x,im.height*y,im.width*w,im.height*h,0,0,512,512);const d=cx.getImageData(0,0,512,512).data,n=512*512,a=new Float32Array(3*n);const means=[.485,.456,.406],stds=[.229,.224,.225];for(let i=0;i<n;i++)for(let k=0;k<3;k++)a[k*n+i]=(d[4*i+k]/255-means[k])/stds[k];return new runtime.Tensor('float32',a,[1,3,512,512])}
function softmax(logits){const max=Math.max(...logits),p=Float64Array.from(logits,x=>Math.exp(x-max)),s=p.reduce((a,b)=>a+b,0);return p.map(x=>x/s)}
export async function gardenPredict(im,progress=()=>{}){const m=await load(progress);let scores=new Float64Array(labels.length),winners=[];for(const crop of [[0,0,1,1],[.15,.08,.71,.87]]){const output=await m.run({pixel_values:pixels(im,crop)}),p=softmax(output.logits.data);let best=0;for(let i=0;i<p.length;i++){scores[i]+=p[i]/2;if(p[i]>p[best])best=i}winners.push(best)}return Array.from(scores,(score,i)=>({label:labels[i][0],genus:labels[i][1],family:labels[i][2],score,source:'garden',agreement:winners.every(x=>x===i)})).sort((a,b)=>b.score-a.score).slice(0,5)}
