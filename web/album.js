const DATABASE='plantcare-my-plants', STORE='plants';
let promise;
function open(){if(!promise)promise=new Promise((resolve,reject)=>{
  const req=indexedDB.open(DATABASE,1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE,{keyPath:'id'})};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);req.onblocked=()=>reject(Error('Album database unavailable'));
}).catch(e=>{promise=null;throw e;});return promise}
async function run(mode,call){const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),r=call(tx.objectStore(STORE));let result; r.onsuccess=()=>{result=r.result};r.onerror=()=>reject(r.error);tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Transaction aborted'));})}
export async function listPlants(){return (await run('readonly',s=>s.getAll())).sort((a,b)=>b.createdAt-a.createdAt)}
export async function savePlant(record){if(!record?.id||!record.photo||!Array.isArray(record.prediction))throw Error('Missing plant data');await run('readwrite',s=>s.put(record));return record.id}
export async function deletePlant(id){return run('readwrite',s=>s.delete(id))}
