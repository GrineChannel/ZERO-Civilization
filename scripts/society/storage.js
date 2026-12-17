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
export function getSociety(owner){
 const raw=world.getDynamicProperty(PREFIX+owner);
 if(typeof raw!=="string")return null;
 try{return JSON.parse(raw);}catch{return null;}
}
export function foundSociety(player,name){
 if(world.getDynamicProperty(PREFIX+player.id)!==undefined)
  throw Error("Civilization data already exists; existing data was preserved");
 const ids=owners();if(ids.length>=MAX_CIVILIZATIONS)throw Error("Civilization limit reached");
 if(!name || name.length>32)throw Error("Name must be 1-32 characters");
 const society=createSociety(player.id,name);
 world.setDynamicProperty(PREFIX+player.id,JSON.stringify(society));
 ids.push(player.id);world.setDynamicProperty(INDEX,JSON.stringify(ids));
 return society;
}
export function saveSociety(s){world.setDynamicProperty(PREFIX+s.owner,JSON.stringify(s));}
export function getSocietyOwners(){return owners();}
export function listSocieties(){return owners().map(getSociety).filter(Boolean);}
