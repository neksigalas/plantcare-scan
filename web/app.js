import {plantProfile,uncertain,gardenProfile,apiProfile} from './care.js';
import {gardenPredict} from './garden.js';
import {listPlants,savePlant,deletePlant} from './album.js';
import {normalizeWater,recordWater,changeInterval,isDue,calendarEvent} from './watering.js';
import {getLanguage,translate,initLanguage} from './i18n.js';
const $=id=>document.getElementById(id);
initLanguage();
let classifier=null,classifierPromise=null,seq=0,currentUrl=null,activeFile=null;
let currentBlob=null,currentPrediction=null,currentSize=null,currentRecord=null,albumRecords=[],albumUrls=[],saving=false,wateringBusy=false,scanMode='identify',healthReturn=null;
const MODEL='onnx-community/house-plant-image-detection-ONNX';
const LIB='https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1';
const icons={
size:'<path d="M4 20V4m0 0h4M4 20h4M2 12h5M13 21c-1-8 0-13 8-17 1 11-2 17-8 17Z"/>',
water:'<path d="M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13Z"/>',
moisture:'<path d="M3 16h18M3 20h18M12 3C10 6 8 8 8 10a4 4 0 0 0 8 0c0-2-2-4-4-7Z"/>',
light:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
feed:'<path d="M8 3h8v4l3 4v9H5v-9l3-4V3Zm0 10h8m-4-3v6"/>',
micro:'<path d="M6 4h12v16H6zM9 8h6M9 12h6M9 16h3"/>',
soil:'<path d="M3 18h18M6 18l2 3h8l2-3M12 18v-8M12 11c-8-4-9-9-9-9 9 0 12 4 9 9Zm0 2c1-8 5-11 9-11 1 8-3 13-9 11Z"/>'
};
function svg(k){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>'}
function show(id){for(const x of ['home','progress','result','error','healthResult'])$(x).classList.toggle('hidden',x!==id);window.scrollTo({top:0,behavior:'instant'})}
function card(label,value,desc,kind,wide=false){const el=document.createElement('article');el.className='card'+(wide?' wide':'');const head=document.createElement('div');head.className='label';head.innerHTML=svg(kind);head.append(document.createTextNode(label));const title=document.createElement('strong');title.textContent=value;const p=document.createElement('p');p.textContent=desc;el.append(head,title,p);$('details').append(el)}
function reset(){seq++;$('waterStatus').textContent='';if(currentUrl)URL.revokeObjectURL(currentUrl);currentUrl=null;activeFile=null;currentBlob=null;currentPrediction=null;currentSize=null;currentRecord=null;scanMode='identify';healthReturn=null;$('file').value='';$('saveStatus').textContent='';show('home');refreshAlbum()}
function loadPicture(file){return new Promise((resolve,reject)=>{const u=URL.createObjectURL(file),im=new Image();im.onload=()=>{URL.revokeObjectURL(u);resolve(im)};im.onerror=()=>{URL.revokeObjectURL(u);reject(new Error('Η φωτογραφία δεν διαβάζεται. Χρησιμοποίησε JPEG, PNG ή WebP.'))};im.src=u})}
function imageExtent(im){const scale=Math.min(1,180/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*scale);c.height=Math.round(im.height*scale);const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,c.width,c.height);const d=x.getImageData(0,0,c.width,c.height).data;let minX=c.width,minY=c.height,maxX=-1,maxY=-1,n=0;
for(let y=0;y<c.height;y++)for(let xx=0;xx<c.width;xx++){let p=4*(y*c.width+xx),r=d[p],g=d[p+1],b=d[p+2];if(g>r*1.12&&g>b*1.10&&g>42&&g-Math.min(r,b)>16){n++;minX=Math.min(minX,xx);minY=Math.min(minY,y);maxX=Math.max(maxX,xx);maxY=Math.max(maxY,y)}}
let frac=n/(c.width*c.height); if(frac<.035||frac>.85)return ['Μη αξιόπιστη εκτίμηση','Η φωτογραφία δεν έχει επαρκή οπτικά στοιχεία για μέγεθος. Δεν υπολογίζουμε ακριβή ποσότητα νερού σε ml.'];const h=(maxY-minY+1)/c.height;const extent=h>.8?'Μεγάλο οπτικό περίγραμμα':h>.48?'Μεσαίο οπτικό περίγραμμα':'Μικρό οπτικό περίγραμμα';return [extent,'Εκτίμηση κάδρου από την ορατή πράσινη επιφάνεια. Δεν είναι πραγματική διάσταση φυτού ή γλάστρας.'];
}
function jpg(im){return new Promise((resolve,reject)=>{const c=document.createElement('canvas'),s=Math.min(1,1280/Math.max(im.width,im.height));c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);c.toBlob(blob=>blob?resolve(blob):reject(new Error('Αποτυχία επεξεργασίας εικόνας.')),'image/jpeg',.9)})}
function setProgress(p){if($('progress').classList.contains('hidden'))return;if(p.status==='progress'){const v=p.progress||0;$('meter').value=v;$('busyPercent').textContent=Math.round(v)+'% · '+(p.file?.endsWith('.onnx')?'μοντέλο AI':'φόρτωση αρχείων');}else if(p.status==='ready'){$('meter').value=100;$('busyPercent').textContent='Έτοιμο για ανάλυση';}}
async function getClassifier(){if(classifier)return classifier;if(!classifierPromise){classifierPromise=(async()=>{const {pipeline,env}=await import(LIB);env.allowLocalModels=false;env.useBrowserCache=true;if(env.backends?.onnx?.wasm){env.backends.onnx.wasm.numThreads=1}return pipeline('image-classification',MODEL,{device:'wasm',dtype:'q4',progress_callback:setProgress});})().then(v=>classifier=v).catch(e=>{classifierPromise=null;throw e;});}return classifierPromise}
function profileName(p){if(!p)return '';if(getLanguage()==='en'){const name=translate(p.name);return /[\u0370-\u03ff]/.test(name)?p.scientific:name;}return p.name}
function render(pred,size){
currentPrediction=pred;currentSize=size;
const first=pred[0],garden=first?.source==='garden',online=first?.source==='plantnet';
const p=online?apiProfile(first):garden?gardenProfile(first):plantProfile(first?.label);
const score=first?.score||0,margin=score-(pred[1]?.score||0);
const isUncertain=online?(score<.65||margin<.18):garden?(!first.agreement||score<.62||margin<.20):uncertain(pred);
const conditional=isUncertain&&p&&(online?score>=.35&&margin>=.15:garden?first.agreement&&score>=.16&&margin>=.05:score>=.10);
const hasCare=p&&((garden||online)?p.hasCare:true);
$('photo').src=currentUrl;$('details').replaceChildren();$('uncertainty').classList.toggle('hidden',!isUncertain&&hasCare);
$('confidence').textContent=(isUncertain?'Ενδεικτική αναγνώριση':'Πιθανή αναγνώριση')+' · '+Math.round(score*100)+'% σκορ μοντέλου'+(online?' · Pl@ntNet':' · τοπικό AI');
$('plantName').textContent=p&&score>=.08?(isUncertain?'Πιθανό: '+profileName(p):profileName(p)):'Δεν αναγνωρίστηκε';$('scientific').textContent=p&&score>=.08?p.scientific:'';
if(isUncertain||!hasCare){$('uncertainty').textContent=conditional&&hasCare?'Το είδος δεν είναι βέβαιο. Οι οδηγίες είναι ενδεικτικές, μόνο αν πρόκειται πράγματι για το πιθανό φυτό. Έλεγξε το χώμα πριν ποτίσεις ή λιπάνεις.':!hasCare&&score>=.08?'Το AI εντόπισε πιθανό είδος, αλλά δεν διαθέτουμε επαληθευμένο προφίλ φροντίδας γι’ αυτό.':'Το AI δεν είναι αρκετά βέβαιο. Δοκίμασε άλλη φωτογραφία με καθαρά φύλλα ή άνθη, ώστε να μη δοθούν λάθος οδηγίες.';}
card('Μέγεθος στο κάδρο',size[0],size[1],'size',true);
if(hasCare&&(!isUncertain||conditional)){
for(const [label,k,icon] of [['Πότισμα','water','water'],['Υγρασία χώματος','moisture','moisture'],['Φως','light','light'],['Λίπανση','feed','feed']])card(label,p[k][0],p[k][1],icon);
card('Ιχνοστοιχεία','Γενικές ανάγκες',p.micro,'micro',true);card('Συνολική φροντίδα','Χώμα και φροντίδα',p.soil+' '+p.careNote,'soil',true);if(p.sourceUrl){const a=document.createElement('a');a.href=p.sourceUrl;a.rel='noopener';a.target='_blank';a.textContent='Πηγή φροντίδας · NC State Extension';a.className='source-link';$('details').append(a);}
}else{card('Ασφαλής προσωρινή φροντίδα','Έλεγξε το χώμα','Μην προσθέσεις νερό ή λίπασμα μόνο από μια αβέβαιη αναγνώριση.','water',true)}
if(isUncertain&&pred.length>1){let alternatives=pred.slice(1,3).filter(x=>x.score>=.035).map(x=>x.source==='plantnet'?(x.commonNames?.[0]||x.label):x.source==='garden'?x.label:(plantProfile(x.label)?.name||x.label));if(alternatives.length)card('Άλλες πιθανές αναγνωρίσεις','Παρόμοια φυτά',alternatives.join(' · '),'soil',true)}
updateSaveState();updateWaterPanel();show('result')
}
async function scan(file){if(!file)return;const id=++seq;if(currentUrl)URL.revokeObjectURL(currentUrl);currentUrl=null;activeFile=file;currentBlob=null;currentPrediction=null;currentSize=null;currentRecord=null;$('saveStatus').textContent='';try{const im=await loadPicture(file);if(id!==seq)return;const size=imageExtent(im),blob=await jpg(im);if(id!==seq)return;currentBlob=blob;currentUrl=URL.createObjectURL(blob);$('previewBusy').src=currentUrl;$('busyTitle').textContent='Αναλύουμε τη φωτογραφία';$('busyText').textContent='Αναγνώριση 87.000+ ειδών από το Pl@ntNet.';$('meter').value=0;$('busyPercent').textContent='';show('progress');
let onlineError=null;try{
$('busyText').textContent='Το Pl@ntNet εξετάζει τη φωτογραφία σας. Δεν χρειάζεται να κατεβάσετε το μοντέλο.';
$('meter').removeAttribute('value');
const response=await fetch('./api/identify?lang='+getLanguage(),{method:'POST',headers:{'Content-Type':'image/jpeg'},body:blob,signal:AbortSignal.timeout(35000)});
const data=await response.json();if(id!==seq)return;
if(response.ok&&data.results?.length){render(data.results,size);return;}
onlineError=data.error||'upstream_unavailable';
if(onlineError==='not_plant'){render([],size);return;}
}catch(e){console.warn('PlantNet API unavailable',e)}
if(id!==seq)return;
$('busyText').textContent=onlineError==='daily_limit'?'Το ημερήσιο δωρεάν όριο εξαντλήθηκε. Δοκιμάζεται το τοπικό AI χωρίς χρέωση.':'Η διαδικτυακή αναγνώριση δεν είναι διαθέσιμη. Δοκιμάζεται το τοπικό AI χωρίς χρέωση.';
$('meter').value=0;
let garden=[];try{garden=await gardenPredict(im,v=>{if(id===seq){$('meter').value=v;$('busyPercent').textContent=Math.round(v)+'% · μοντέλο φυτών κήπου';if(v===100)$('busyText').textContent='Αναγνώριση φυτού στη συσκευή σας…'}})}catch(e){console.warn('PlantNet',e)}if(id!==seq)return;
const g=garden[0],gGap=(g?.score||0)-(garden[1]?.score||0);
let results=garden;
if(!g||!g.agreement||g.score<.23||gGap<.09){$('busyTitle').textContent='Ελέγχουμε και φυτά εσωτερικού χώρου';$('busyText').textContent='Δεύτερος έλεγχος με ειδικό μοντέλο για 47 κοινά φυτά εσωτερικού χώρου.';try{const m=await getClassifier();if(id!==seq)return;const indoor=await m(currentUrl,{top_k:3});if(!g||(indoor[0]?.score||0)>=.50||(indoor[0]?.score||0)>=.12&&(!g.agreement||g.score<.23))results=indoor;}catch(e){console.warn('Indoor model',e)}}
if(id!==seq)return;if(!results.length)throw Error('AI unavailable');render(results,size)}catch(e){if(id!==seq)return;console.error(e);$('errorText').textContent=e?.message?.includes('φωτογραφία')?e.message:'Το τοπικό AI δεν φορτώθηκε ή η συσκευή δεν το υποστηρίζει. Έλεγξε τη σύνδεση στο διαδίκτυο για την πρώτη λήψη και δοκίμασε ξανά. Καμία ανάλυση δεν επινοήθηκε.';show('error')}}

function displayDate(ms){return new Intl.DateTimeFormat(getLanguage()==='en'?'en-GB':'el-GR',{day:'numeric',month:'short',year:'numeric'}).format(new Date(ms))}
function updateSaveState(){const saved=!!currentRecord;$('savePlant').disabled=saved||!currentBlob||saving;$('saveLabel').textContent=saved?'Αποθηκεύτηκε στα φυτά μου':'Αποθήκευση στα φυτά μου';$('savedDate').classList.toggle('hidden',!saved);$('savedDate').textContent=saved?'Αποθηκεύτηκε '+displayDate(currentRecord.createdAt):'';$('removePlant').classList.toggle('hidden',!saved);updateWaterPanel()}
function renderAlbum(){
  for(const u of albumUrls)URL.revokeObjectURL(u);albumUrls=[];
  const root=$('albumGrid');root.replaceChildren();$('albumCount').textContent=String(albumRecords.length);const due=albumRecords.filter(p=>isDue(p)).length;$('dueNotice').classList.toggle('hidden',due===0);$('dueTitle').textContent=due===1?'1 φυτό χρειάζεται έλεγχο υγρασίας':due+' φυτά χρειάζονται έλεγχο υγρασίας';
  $('albumEmpty').classList.toggle('hidden',albumRecords.length>0);$('searchBox').classList.toggle('hidden',albumRecords.length===0);
  const query=$('albumSearch').value.trim().toLocaleLowerCase('el-GR');
  const records=albumRecords.filter(r=>!query||[r.name,r.scientific,translate(r.name,'en')].some(x=>(x||'').toLocaleLowerCase('el-GR').includes(query)));
  if(albumRecords.length&& !records.length){$('albumStatus').textContent='Δεν βρέθηκε φυτό με αυτό το όνομα.';return}
  $('albumStatus').textContent='';
  for(const plant of records){
    const button=document.createElement('button');button.type='button';button.className='plant-card';
    button.setAttribute('aria-label','Δες τις οδηγίες για '+plant.name);
    const img=document.createElement('img');const url=URL.createObjectURL(plant.photo);albumUrls.push(url);img.src=url;img.alt='';img.loading='lazy';
    const body=document.createElement('div');body.className='plant-card-body';
    const title=document.createElement('span');title.className='plant-card-title';title.textContent=getLanguage()==='en'&&/[\u0370-\u03ff]/.test(translate(plant.name))?(plant.scientific||translate(plant.name)):plant.name;
    const sci=document.createElement('span');sci.className='plant-card-scientific';sci.textContent=plant.scientific||'Αποθηκευμένη φωτογραφία';
    const date=document.createElement('span');date.className='plant-card-date';date.textContent=displayDate(plant.createdAt);
    const check=document.createElement('span');check.className='plant-card-due'+(isDue(plant)?' overdue':'');check.textContent=isDue(plant)?'Εκκρεμεί έλεγχος υγρασίας':'Έλεγχος: '+displayDate(normalizeWater(plant).nextCheckAt);body.append(title,sci,date,check);button.append(img,body);
    button.addEventListener('click',()=>openSaved(plant));root.append(button);
  }
}
async function refreshAlbum(){try{albumRecords=await listPlants();renderAlbum()}catch(e){console.warn('Album',e);$('albumStatus').textContent='Η αποθήκευση δεν είναι διαθέσιμη σε αυτόν τον browser.';}}
function openSaved(plant){
  scanMode='identify';healthReturn=null;seq++;if(currentUrl)URL.revokeObjectURL(currentUrl);currentRecord=plant;currentBlob=plant.photo;currentUrl=URL.createObjectURL(currentBlob);$('saveStatus').textContent='';render(plant.prediction,plant.size);
}
async function storeCurrent(){
  if(saving||currentRecord||!currentBlob||!currentPrediction||!currentSize)return;
  const mySeq=seq;const record={id:crypto.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2),createdAt:Date.now(),photo:currentBlob,prediction:currentPrediction,size:currentSize,name:(currentPrediction[0]?.source==='plantnet'?apiProfile(currentPrediction[0])?.name:currentPrediction[0]?.source==='garden'?gardenProfile(currentPrediction[0])?.name:plantProfile(currentPrediction[0]?.label)?.name)||$('plantName').textContent,scientific:$('scientific').textContent};
  saving=true;updateSaveState();
  try{await savePlant(record);if(seq===mySeq){currentRecord=record;updateWaterPanel();$('saveStatus').textContent='Το φυτό και οι οδηγίες αποθηκεύτηκαν στη συσκευή σου.';}refreshAlbum()}
  catch(e){console.warn('Save plant',e);if(seq===mySeq)$('saveStatus').textContent='Η αποθήκευση δεν ολοκληρώθηκε. Έλεγξε τον διαθέσιμο χώρο και δοκίμασε ξανά.'}
  finally{saving=false;updateSaveState()}
}
$('savePlant').addEventListener('click',storeCurrent);
$('albumSearch').addEventListener('input',renderAlbum);
$('albumJump').addEventListener('click',()=>$('album').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'}));
$('homeBrand').addEventListener('click',reset);
$('backHome').addEventListener('click',reset);
$('galleryHome').addEventListener('click',()=>{scanMode='identify';healthReturn=null;$('file').click()});
$('removePlant').addEventListener('click',()=>{if(currentRecord)$('removeDialog').showModal()});
$('cancelRemove').addEventListener('click',()=>$('removeDialog').close());
$('confirmRemove').addEventListener('click',async()=>{if(!currentRecord)return;const id=currentRecord.id;try{await deletePlant(id);$('removeDialog').close();reset()}catch(e){$('removeDialog').close();$('saveStatus').textContent='Η αφαίρεση δεν ολοκληρώθηκε.';}});
refreshAlbum();


function updateWaterPanel(){
 const saved=!!currentRecord;$('wateringPanel').classList.toggle('hidden',!saved);if(!saved)return;
 const w=normalizeWater(currentRecord),last=w.events.filter(x=>x.kind==='water').at(-1);
 $('lastWater').textContent=last?displayDate(last.at):'Δεν έχει καταγραφεί';
 $('nextWater').textContent=isDue(currentRecord)?'Σήμερα · εκκρεμεί':displayDate(w.nextCheckAt);
 $('wateringNext').textContent=isDue(currentRecord)?'Ώρα να ελέγξεις αν έχει στεγνώσει το χώμα.':'Συνέχισε τη φροντίδα ανάλογα με την υγρασία.';
 $('intervalDays').value=String(w.intervalDays);
 const list=$('waterEvents');list.replaceChildren();
 if(!w.events.length){const li=document.createElement('li');li.textContent='Δεν υπάρχουν ακόμη καταγραφές.';list.append(li)}
 for(const e of [...w.events].reverse().slice(0,12)){const li=document.createElement('li');li.textContent=displayDate(e.at)+' · '+(e.kind==='water'?'Πότισμα':'Έλεγχος χωρίς πότισμα');list.append(li)}
}
async function updateWater(transform,message){
 if(!currentRecord||wateringBusy)return;wateringBusy=true;const sourceId=currentRecord.id;let plant;
 $('waterToday').disabled=true;$('checkToday').disabled=true;$('intervalDays').disabled=true;
 try{plant=transform(currentRecord);await savePlant(plant);if(currentRecord?.id===sourceId){currentRecord=plant;updateWaterPanel();$('waterStatus').textContent=message;}await refreshAlbum()}catch(e){if(currentRecord?.id===sourceId)$('waterStatus').textContent='Δεν αποθηκεύτηκε η καταγραφή.';}
 finally{wateringBusy=false;$('waterToday').disabled=false;$('checkToday').disabled=false;$('intervalDays').disabled=false}
}
$('waterToday').addEventListener('click',()=>updateWater(p=>recordWater(p,'water'),'Το πότισμα καταγράφηκε.'));
$('checkToday').addEventListener('click',()=>updateWater(p=>recordWater(p,'check'),'Ο έλεγχος καταγράφηκε. Επανέλεγχος αύριο.'));
$('intervalDays').addEventListener('change',()=>updateWater(p=>changeInterval(p,Number($('intervalDays').value)),'Το διάστημα ελέγχου ενημερώθηκε.'));
$('calendarReminder').addEventListener('click',()=>{
 if(!currentRecord)return;const b=new Blob([calendarEvent(currentRecord,Date.now(),getLanguage())],{type:'text/calendar;charset=utf-8'}),url=URL.createObjectURL(b),link=document.createElement('a');link.href=url;link.download='plantcare-reminder.ics';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);$('waterStatus').textContent='Άνοιξε το αρχείο και πρόσθεσε την υπενθύμιση στο ημερολόγιό σου.';
});
function startHealth(fromPlant=false){
 healthReturn=fromPlant&&currentBlob&&currentPrediction&&currentSize?{photo:currentBlob,prediction:currentPrediction,size:currentSize,record:currentRecord}:null;
 openCamera('health');
}
function backFromHealth(){
 if(healthReturn){const r=healthReturn;healthReturn=null;seq++;if(currentUrl)URL.revokeObjectURL(currentUrl);currentBlob=r.photo;currentUrl=URL.createObjectURL(r.photo);currentRecord=r.record;scanMode='identify';$('saveStatus').textContent='';render(r.prediction,r.size);}
 else reset();
}
$('healthHome').addEventListener('click',()=>startHealth(false));
$('healthFromPlant').addEventListener('click',()=>startHealth(true));
$('healthBack').addEventListener('click',backFromHealth);
$('healthAgain').addEventListener('click',()=>openCamera('health'));
function diseaseName(d){const code=d.code||'',s=d.label||'';if(/APHIS|APHID/i.test(code+' '+s))return 'Αφίδες (μελίγκρα)';if(/COCC|DIASP|PSEUDOC/i.test(code+' '+s))return 'Πιθανά κοκκοειδή';if(/TETRAN|TETUR/i.test(code+' '+s))return 'Πιθανός τετράνυχος';if(/BOTRY|BOTRC/i.test(code+' '+s))return 'Βοτρύτης';if(/ERYS|OIDI|PODOSPH/i.test(code+' '+s))return 'Πιθανό ωίδιο';if(/PHYTOPH|PHYT/i.test(code+' '+s))return 'Πιθανή προσβολή από Phytophthora';return getLanguage()==='en'&&/[\u0370-\u03ff]/.test(translate(s))?(code||'Unknown condition'):s||code}
function healthAdvice(label,title,body){const el=document.createElement('article');el.className='card';const h=document.createElement('div');h.className='label';h.textContent=label;const st=document.createElement('strong');st.textContent=title;const p=document.createElement('p');p.textContent=body;el.append(h,st,p);$('healthAdvice').append(el)}
let lastHealth={results:[],error:null};
function renderHealth(results,error=null){lastHealth={results,error};
 $('healthPhoto').src=currentUrl;$('healthCandidates').replaceChildren();$('healthAdvice').replaceChildren();
 const first=results[0],grouped=new Map();for(const d of results){const label=diseaseName(d);grouped.set(label,(grouped.get(label)||0)+d.score)}const groups=[...grouped.entries()].sort((a,b)=>b[1]-a[1]);const groupScore=groups[0]?.[0]===diseaseName(first||{})?groups[0][1]:(first?.score||0);const secondGroup=groups[0]?.[0]===diseaseName(first||{})?(groups[1]?.[1]||0):(results[1]?.score||0);const strong=first&&groupScore>=.65&&groupScore-secondGroup>=.20,moderate=first&&groupScore>=.35&&groupScore-secondGroup>=.10;
 $('healthConfidence').textContent=first?(groupScore>first.score+.005?'Συνολικό σκορ ομάδας ':'Σκορ μοντέλου ')+Math.round(Math.min(1,groupScore)*100)+'% · Pl@ntNet':'Δεν υπάρχει σαφής αναγνώριση';
 $('healthName').textContent=strong||moderate?'Πιθανή ένδειξη: '+diseaseName(first):'Χωρίς ασφαλή διάγνωση';
 $('healthSubtitle').textContent=strong||moderate?'Το AI δεν υποκαθιστά έλεγχο από γεωπόνο.':'Η φωτογραφία δεν αποδεικνύει ότι το φυτό είναι υγιές.';
 $('healthNotice').textContent=error==='daily_limit'?'Εξαντλήθηκε το κοινό όριο δωρεάν αναγνωρίσεων. Δοκίμασε αύριο.':error==='not_plant'?'Δεν βρέθηκε αρκετά σαφές δείγμα φυτού. Φωτογράφισε κοντά ένα φύλλο με το πρόβλημα.':error?'Η υπηρεσία ελέγχου υγείας δεν είναι διαθέσιμη. Δοκίμασε αργότερα.':strong?'Το AI βρήκε πιθανή προσβολή. Επιβεβαίωσε τα σημάδια πριν από οποιαδήποτε θεραπεία.':moderate?'Υπάρχει πιθανή ένδειξη αλλά όχι σίγουρη διάγνωση.':'Η αναγνώριση είναι αβέβαιη ή το είδος/πρόβλημα δεν υποστηρίζεται. Δοκίμασε καθαρή κοντινή φωτογραφία του συμπτώματος.';
 const list=results.slice(0,3).filter(d=>d.score>=.03);
 if(!list.length){const p=document.createElement('p');p.className='album-note';p.textContent='Δεν προέκυψε συγκεκριμένη ένδειξη.';$('healthCandidates').append(p)}
 for(const d of list){const el=document.createElement('article');el.className='disease-card';const top=document.createElement('div'),nam=document.createElement('strong'),score=document.createElement('span');nam.textContent=diseaseName(d);score.textContent=Math.round(d.score*100)+'%';top.append(nam,score);const meter=document.createElement('progress');meter.max=1;meter.value=Math.max(0,Math.min(1,d.score));meter.setAttribute('aria-label','Σκορ μοντέλου');const p=document.createElement('p');p.textContent=(getLanguage()==='en'&&/[\u0370-\u03ff]/.test(translate(d.label))?d.code:d.label+' · '+d.code);el.append(top,meter,p);if(/^[A-Z0-9]{3,12}$/i.test(d.code)){const a=document.createElement('a');a.href='https://gd.eppo.int/taxon/'+encodeURIComponent(d.code);a.target='_blank';a.rel='noopener';a.textContent='Πληροφορίες EPPO';el.append(a)}$('healthCandidates').append(el)}
 if((strong||moderate)&&/APHIS|APHID/i.test((first.code||'')+' '+first.label))healthAdvice('Πιθανό παράσιτο','Έλεγξε για μικρά έντομα','Κοίτα στις κορυφές των βλαστών και την κάτω πλευρά των φύλλων για αποικίες και κολλώδη υπολείμματα. Αν επιβεβαιωθούν, απομάκρυνε το φυτό από τα άλλα.');
 else if(strong||moderate)healthAdvice('Πιθανό πρόβλημα','Επιβεβαίωσε τα ορατά σημάδια','Έλεγξε την κάτω όψη των φύλλων, βλαστούς και τυχόν εξάπλωση. Σε ύποπτη μεταδοτική προσβολή κράτησε, εφόσον γίνεται, τη γλάστρα χωριστά και ζήτησε επιβεβαίωση.');
 healthAdvice('Πότισμα και υγρασία','Έλεγξε πρώτα το χώμα','Κιτρινίσματα και μάρανση μπορεί να προκληθούν από υπερβολικό αλλά και από ανεπαρκές πότισμα. Έλεγξε αποστράγγιση και υγρασία πριν προσθέσεις νερό.');
 healthAdvice('Φως και θρέψη','Έλεγξε τις συνθήκες','Απότομη έκθεση σε ήλιο, κρύο και διατροφικά προβλήματα μπορούν να μοιάζουν με ασθένειες. Μην προσθέσεις τυχαία λίπασμα ή ιχνοστοιχεία.');
 show('healthResult')
}
async function healthScan(file){
 if(!file)return;const id=++seq;if(currentUrl)URL.revokeObjectURL(currentUrl);currentUrl=null;currentRecord=null;
 try{const im=await loadPicture(file);if(id!==seq)return;const blob=await jpg(im);if(id!==seq)return;currentUrl=URL.createObjectURL(blob);$('previewBusy').src=currentUrl;$('busyTitle').textContent='Έλεγχος υγείας φυτού';$('busyText').textContent='Το Pl@ntNet εξετάζει πιθανά σημάδια ασθενειών και παρασίτων.';$('meter').removeAttribute('value');$('busyPercent').textContent='';show('progress');
 let data;try{const response=await fetch('./api/health?lang='+getLanguage(),{method:'POST',headers:{'Content-Type':'image/jpeg'},body:blob,signal:AbortSignal.timeout(35000)});data=await response.json();if(!response.ok)data={error:data.error||'upstream_unavailable'};}catch{data={error:'upstream_unavailable'}}if(id!==seq)return;renderHealth(data.results||[],data.error);
 }catch(e){if(id!==seq)return;$('errorText').textContent='Η φωτογραφία δεν διαβάζεται. Δοκίμασε άλλη φωτογραφία.';show('error')}
}
function dispatchScan(file){return scanMode==='health'?healthScan(file):scan(file)}
let mediaStream=null,cameraToken=0,installPrompt=null;
const stopCamera=()=>{cameraToken++;if(mediaStream){for(const tr of mediaStream.getTracks())tr.stop();mediaStream=null;}$('cameraVideo').srcObject=null;$('cameraScreen').classList.add('hidden');document.body.style.overflow='';};
async function openCamera(mode="identify"){
scanMode=mode==='health'?'health':'identify';$('cameraTitle').textContent=scanMode==='health'?'Φωτογράφισε το σύμπτωμα':'Φωτογράφισε το φυτό';$('cameraHint').textContent=scanMode==='health'?'Πλησίασε το φύλλο ή το σημείο με το πρόβλημα. Χρησιμοποίησε καθαρό, φυσικό φως.':'Κράτησε ολόκληρο το φυτό και τη γλάστρα στο κάδρο.';
const token=++cameraToken;$('cameraScreen').classList.remove('hidden');document.body.style.overflow='hidden';$('shutter').disabled=true;$('cameraMessage').classList.remove('hidden');$('cameraMessage').textContent='Η κάμερα ανοίγει…';
try{if(!navigator.mediaDevices?.getUserMedia)throw Error('camera unavailable');const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});
if(token!==cameraToken){stream.getTracks().forEach(t=>t.stop());return}mediaStream=stream;const video=$('cameraVideo');video.srcObject=stream;await video.play();if(token!==cameraToken)return;$('cameraMessage').classList.add('hidden');$('shutter').disabled=false;
}catch(e){if(token!==cameraToken)return;$('cameraMessage').textContent='Δεν είναι διαθέσιμη η κάμερα. Πάτησε το εικονίδιο φωτογραφίας επάνω δεξιά για να επιλέξεις υπάρχουσα φωτογραφία.';}
}
$('shutter').addEventListener('click',()=>{const v=$('cameraVideo');if(!v.videoWidth||!v.videoHeight)return;$('shutter').disabled=true;const c=document.createElement('canvas'),scale=Math.min(1,1440/Math.max(v.videoWidth,v.videoHeight));c.width=Math.round(v.videoWidth*scale);c.height=Math.round(v.videoHeight*scale);c.getContext('2d').drawImage(v,0,0,c.width,c.height);c.toBlob(blob=>{stopCamera();if(blob)dispatchScan(new File([blob],'plant-photo.jpg',{type:'image/jpeg'}))},'image/jpeg',.92)});
$('closeCamera').addEventListener('click',stopCamera);
$('gallery').addEventListener('click',()=>$('file').click());
$('capture').addEventListener('click',()=>{healthReturn=null;openCamera('identify')});
$('file').addEventListener('change',()=>{const file=$('file').files[0];$('file').value='';if(file){stopCamera();dispatchScan(file)}});
$('again').addEventListener('click',()=>{reset();openCamera('identify')});$('cancel').addEventListener('click',()=>{if(scanMode==='health')backFromHealth();else reset()});$('tryAgain').addEventListener('click',()=>{const mode=scanMode;openCamera(mode)});
window.addEventListener('pagehide',stopCamera);
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;$('nativeInstall').classList.remove('hidden')});
window.addEventListener('appinstalled',()=>{installPrompt=null;$('installDialog').close();$('install').textContent='Εγκαταστάθηκε';$('nativeInstall').classList.add('hidden')});
$('install').addEventListener('click',()=>$('installDialog').showModal());
$('closeInstall').addEventListener('click',()=>$('installDialog').close());
$('nativeInstall').addEventListener('click',async()=>{if(!installPrompt)return;const event=installPrompt;installPrompt=null;await event.prompt();await event.userChoice;$('nativeInstall').classList.add('hidden');});
if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true)$('install').textContent='Οδηγίες';
document.addEventListener('plantcare-language',()=>{if(!$('result').classList.contains('hidden')&&currentPrediction&&currentSize)render(currentPrediction,currentSize);else if(!$('healthResult').classList.contains('hidden'))renderHealth(lastHealth.results,lastHealth.error);renderAlbum();});
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('PWA',e));
