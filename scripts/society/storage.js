import {world} from "@minecraft/server";
import {createSociety,MAX_CIVILIZATIONS} from "./model.js";
const PREFIX="zero:civ:society:";
const INDEX="zero:civ:society:index";
function owners(){
 const raw=world.getDynamicProperty(INDEX);
 if(raw===undefined)return [];
 let ids;
 try{ids=JSON.parse(raw);}catch{throw Error("Civilization index is damaged; existing data was preserved");}
 if(!Array.isArray(ids)||ids.some(id=>typeof id!=="string"||!id.length))
  throw Error("Civilization index is invalid; existing data was preserved");
 return [...new Set(ids)];
}
function validSociety(s,owner){
 const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
 const number=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
 if(!object(s)||s.owner!==owner||typeof s.name!=="string"||!s.name.length)return false;
 if(!object(s.population)||!["children","adults","elders"].every(k=>Number.isSafeInteger(s.population[k])&&s.population[k]>=0))return false;
 if(!["day","food","housing","morale","health","loyalty","education","security","wealth","birthProgress","ageProgress"].every(k=>number(s[k])))return false;
 return object(s.policy)&&number(s.policy.tax)&&number(s.policy.foodPriority)
  &&object(s.culture)&&number(s.culture.tradition)&&number(s.culture.openness)&&Array.isArray(s.events);
}
export function getSociety(owner,strict=false){
 const raw=world.getDynamicProperty(PREFIX+owner);
 if(raw===undefined)return null;
 let society;
 if(typeof raw==="string"){
  try{society=JSON.parse(raw);}catch{}
 }
 if(validSociety(society,owner))return society;
 if(strict===true)throw Error("Civilization save is unreadable or invalid; existing data preserved");
 return null;
}
export function foundSociety(player,name){
 if(world.getDynamicProperty(PREFIX+player.id)!==undefined){
  const existing=getSociety(player.id);
  if(!existing)throw Error("Civilization data already exists; existing data was preserved");
  const registered=owners();
  if(registered.includes(player.id))throw Error("Civilization already founded");
  if(registered.length>=MAX_CIVILIZATIONS)throw Error("Civilization limit reached; saved society preserved");
  registered.push(player.id);
  world.setDynamicProperty(INDEX,JSON.stringify(registered));
  return existing;
 }
 const ids=owners();if(ids.length>=MAX_CIVILIZATIONS)throw Error("Civilization limit reached");
 if(typeof name!=="string")throw Error("Name must be 1-32 characters");
 name=name.trim().replace(/\s+/g," ");
 if(!name||name.length>32)throw Error("Name must be 1-32 characters");
 if(/[\u0000-\u001f\u007f§]/.test(name))
  throw Error("Name cannot contain control or formatting characters");
 const society=createSociety(player.id,name);
 world.setDynamicProperty(PREFIX+player.id,JSON.stringify(society));
 ids.push(player.id);world.setDynamicProperty(INDEX,JSON.stringify(ids));
 return society;
}
export function saveSociety(s){world.setDynamicProperty(PREFIX+s.owner,JSON.stringify(s));}
export function getSocietyOwners(){return owners();}
export function listSocieties(){return owners().map(getSociety).filter(Boolean);}
