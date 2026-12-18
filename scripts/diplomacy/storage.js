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
  return d;
 }catch(e){throw Error("Diplomacy data unreadable: "+e);}
}
export function saveDiplomacy(data){
 const json=JSON.stringify(data);
 if(json.length>29000)throw Error("Diplomacy storage full");
 world.setDynamicProperty(KEY,json);
}
