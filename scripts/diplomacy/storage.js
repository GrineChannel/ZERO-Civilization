import {world} from "@minecraft/server";
const KEY="zero:civ:diplomacy:v1";
export function loadDiplomacy(){
 const raw=world.getDynamicProperty(KEY);
 if(raw===undefined)return {nextId:1,relations:{},proposals:[],treaties:[]};
 if(typeof raw!=="string")throw Error("Diplomacy data has invalid type; existing data preserved");
 try{
  const d=JSON.parse(raw);
  if(!d||typeof d!=="object"||!Array.isArray(d.proposals)||!Array.isArray(d.treaties))throw Error("Invalid diplomacy state");
  if(!Number.isSafeInteger(d.nextId)||d.nextId<1||d.nextId>=Number.MAX_SAFE_INTEGER||
     !d.relations||typeof d.relations!=="object"||Array.isArray(d.relations)||
     d.proposals.some(p=>!p||!Number.isSafeInteger(p.id)||p.id<1||p.id>=d.nextId))
   throw Error("Invalid diplomacy index");
  if(new Set(d.proposals.map(p=>p.id)).size!==d.proposals.length)
   throw Error("Duplicate diplomacy proposal IDs");
  const owner=v=>typeof v==="string"&&v.length>0;
  const pair=(a,b)=>owner(a)&&owner(b)&&a!==b;
  const type=v=>typeof v==="string"&&v.length>0;
  if(d.proposals.some(p=>!pair(p.from,p.to)||!type(p.type))||
     d.treaties.some(t=>!t||!pair(t.a,t.b)||!type(t.type))||
     Object.values(d.relations).some(r=>!r||!Number.isFinite(r.trust)||r.trust< -100||r.trust>100||
       !Number.isFinite(r.tension)||r.tension<0||r.tension>100||!Array.isArray(r.history)))
   throw Error("Invalid diplomacy participants or relations");
  return d;
 }catch(e){throw Error("Diplomacy data unreadable: "+e);}
}
export function saveDiplomacy(data){
 const json=JSON.stringify(data);
 if(json.length>29000)throw Error("Diplomacy storage full");
 world.setDynamicProperty(KEY,json);
}
