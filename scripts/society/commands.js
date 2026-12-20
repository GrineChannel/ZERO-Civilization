import {foundSociety,getSociety} from "./storage.js";
import {totalPopulation} from "./model.js";
export function societyCommand(player,args){
 if(args[1]==="found"){
  const s=foundSociety(player,args.slice(2).join(" "));
  player.sendMessage("§aCivilization founded: "+s.name);
  return true;
 }
 if(args[1]==="society"){
  const s=getSociety(player.id,true);
  if(!s){player.sendMessage("§eUse /scriptevent zero:civ found <name>");return true;}
  player.sendMessage("§6"+s.name+" §7Day "+s.day+" | Population "+totalPopulation(s)+
   " (children "+s.population.children+", adults "+s.population.adults+", elders "+s.population.elders+
   ") | Food "+s.food+" | Housing "+s.housing+" | Morale "+s.morale+
   " | Health "+s.health+" | Loyalty "+s.loyalty+" | Wealth "+s.wealth);
  return true;
 }
 if(args[1]==="events"){
  const s=getSociety(player.id,true);
  if(!s){player.sendMessage("Found a civilization first");return true;}
  const page=args[2]===undefined?1:Number(args[2]);
  const pages=Math.max(1,Math.ceil(s.events.length/10));
  if(!Number.isSafeInteger(page)||page<1||page>pages){
   player.sendMessage("Use /scriptevent zero:civ events <page 1-"+pages+">");return true;
  }
  const end=s.events.length-(page-1)*10;
  const events=s.events.slice(Math.max(0,end-10),end);
  player.sendMessage(events.length?"Events "+page+"/"+pages+"\n"+events.map(e=>"Day "+e.day+": "+e.text).join("\n"):"No events");
  return true;
 }
 return false;
}
