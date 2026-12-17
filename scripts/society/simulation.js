import {familyDay} from "../families/model.js";
import {educationDay} from "../education/model.js";
import {researchDay} from "../research/model.js";
import {militaryDay} from "../military/model.js";
import {economyDay} from "../economy/model.js";
import {politicalDay} from "../politics/engine.js";
import {advanceDay} from "./model.js";
import {getSocietyOwners,getSociety,saveSociety} from "./storage.js";
let cursor=0;
export function tickSocieties(){
 // Process one civilization per invocation to spread CPU cost across ticks.
 try{
  const owners=getSocietyOwners();
  if(!owners.length)return;
  cursor%=owners.length;
  const s=getSociety(owners[cursor++]);
  if(!s)return;
  advanceDay(s);politicalDay(s);economyDay(s);militaryDay(s);
  researchDay(s);educationDay(s);familyDay(s);saveSociety(s);
 }catch(e){console.warn("[ZERO Civ society] "+e);}
}
