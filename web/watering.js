const dayMS=86400000;
export function defaultInterval(plant){
 const profile=plant?.prediction?.[0],name=(profile?.label||'').toLowerCase(),genus=(profile?.genus||name.split(' ')[0]).toLowerCase();
 if(['aloe','crassula','kalanchoe','echeveria','agave','cistus','lavandula','olea','yucca','beaucarnea','zamioculcas','thymus','origanum','juniperus','pinus','pistacia','nerium','rosemary','snake','jade','sago','aloe','pony','zz'].some(x=>genus===x||name.startsWith(x+' ')))return 4;
 if(['ruellia','calathea','maranta','anthurium','asplenium','nephrolepis','spathiphyllum','hydrangea','alocasia','dionaea','ctenanthe','asparagus','venus','prayer','peace','boston','elephant'].some(x=>genus===x||name.startsWith(x+' ')))return 1;
 return 2;
}
export function normalizeWater(plant){
 const w=plant?.watering||{},interval=[1,2,3,4,5,7,10,14].includes(w.intervalDays)?w.intervalDays:defaultInterval(plant);
 return {intervalDays:interval,events:Array.isArray(w.events)?w.events.filter(x=>['water','check'].includes(x.kind)&&Number.isFinite(x.at)).sort((a,b)=>a.at-b.at):[],nextCheckAt:Number.isFinite(w.nextCheckAt)?w.nextCheckAt:plant.createdAt};
}
export function nextDate(now,days){const d=new Date(now);d.setDate(d.getDate()+days);d.setHours(9,0,0,0);return d.getTime();}
export function recordWater(plant,kind,now=Date.now()){const w=normalizeWater(plant);if(!['water','check'].includes(kind))throw Error('invalid action');w.events.push({kind,at:now});w.nextCheckAt=nextDate(now,kind==='check'?1:w.intervalDays);return {...plant,watering:w};}
export function changeInterval(plant,days,now=Date.now()){const w=normalizeWater(plant);if(![1,2,3,4,5,7,10,14].includes(days))return plant;w.intervalDays=days;const last=w.events.at(-1);w.nextCheckAt=last?nextDate(last.at,last.kind==='check'?1:days):now;return {...plant,watering:w};}
export const isDue=(plant,now=Date.now())=>normalizeWater(plant).nextCheckAt<=now;
function escapeICS(value){return String(value).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');}
function utc(ms){return new Date(ms).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');}
export function calendarEvent(plant,now=Date.now(),lang='el'){const w=normalizeWater(plant);let start=w.nextCheckAt;if(start<now)start=now+15*60*1000;return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//PlantCare Scan//Garden//EL','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+plant.id+'-'+start+'@plantcare-scan','DTSTAMP:'+utc(now),'DTSTART:'+utc(start),'DTEND:'+utc(start+15*60*1000),'SUMMARY:'+escapeICS((lang==='en'?'Soil moisture check: ':'Έλεγχος υγρασίας: ')+(lang==='en'?plant.scientific||plant.name:plant.name)),'DESCRIPTION:'+escapeICS(lang==='en'?'Check soil moisture; water only if needed. This is not a watering instruction.':'Έλεγξε το χώμα και πότισε μόνο εφόσον το χρειάζεται. Δεν είναι εντολή ποτίσματος.'),'BEGIN:VALARM','TRIGGER:-PT15M','ACTION:DISPLAY',(lang==='en'?'DESCRIPTION:Check plant soil moisture':'DESCRIPTION:Έλεγξε την υγρασία του φυτού'),'END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');}
