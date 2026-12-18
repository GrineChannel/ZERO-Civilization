import {world} from "@minecraft/server";
const KEY="zero:civ:territory:v1";
const MAX_CELLS=300;
export function loadTerritory(){
 const raw=world.getDynamicProperty(KEY);
 if(raw===undefined)return {};
 if(typeof raw!=="string")throw Error("Territory data has invalid type; existing claims preserved");
 let data;
 try{data=JSON.parse(raw);}catch{throw Error("Territory data unreadable; existing claims preserved");}
 if(!data||typeof data!=="object"||Array.isArray(data))
  throw Error("Invalid territory map; existing claims preserved");
 for(const [key,cell] of Object.entries(data)){
  if(!cell||typeof cell!=="object"||Array.isArray(cell)||
     typeof cell.owner!=="string"||!cell.owner.length||
     typeof cell.dimension!=="string"||!cell.dimension.length||
     !Number.isSafeInteger(cell.x)||!Number.isSafeInteger(cell.z)||
     key!==cell.dimension+"|"+cell.x+"|"+cell.z)
   throw Error("Invalid territory cell; existing claims preserved");
 }
 return data;
}
export function saveTerritory(data){
 if(Object.keys(data).length>MAX_CELLS)throw Error("World territory limit: "+MAX_CELLS+" chunks");
 world.setDynamicProperty(KEY,JSON.stringify(data));
}
export function territoriesFor(owner){
 return Object.entries(loadTerritory()).filter(([,cell])=>cell.owner===owner);
}
