import {familyCommand} from "./families/commands.js";
import {educationCommand} from "./education/commands.js";
import {researchCommand} from "./research/commands.js";
import {diplomacyCommand} from "./diplomacy/commands.js";
import {militaryCommand} from "./military/commands.js";
import {economyCommand} from "./economy/commands.js";
import {territoryCommand} from "./territory/commands.js";
import {politicsCommand} from "./politics/commands.js";
import {tickSocieties} from "./society/simulation.js";
import {societyCommand} from "./society/commands.js";
import {world,system} from "@minecraft/server";
import {BLUEPRINTS} from "./buildings/blueprints.js";
import {enqueue,readJobs,resources,grantStarterResources,clearCompletedJobs,resumeJob} from "./buildings/queue.js";
import {processConstruction} from "./buildings/worker.js";
import {recruit,crewStatus} from "./workers/crews.js";
system.runInterval(processConstruction,20);
system.runInterval(tickSocieties,1200);
function dispatchCommand(player,message){
  const args=message.trim().split(/\s+/);
  const playerId=player.id;
  system.run(()=>{
    try{
      player=world.getAllPlayers().find(candidate=>candidate.id===playerId);
      if(!player)return;
      if(societyCommand(player,args))return;
      if(politicsCommand(player,args))return;
      if(territoryCommand(player,args))return;
      if(economyCommand(player,args))return;
      if(militaryCommand(player,args))return;
      if(diplomacyCommand(player,args))return;
      if(researchCommand(player,args))return;
      if(educationCommand(player,args))return;
      if(familyCommand(player,args))return;
      if(args[1]==="start")player.sendMessage(grantStarterResources(player)?"§aStarter stock granted":"§eAlready claimed");
      else if(args[1]==="recruit"){const c=recruit(player);player.sendMessage("§aBuilder recruited #"+c.id);}
      else if(args[1]==="crew"){
        const cs=crewStatus(player.id);
        player.sendMessage(cs.length?cs.map(c=>"#"+c.id+" skill "+c.skill+" energy "+c.energy+" task "+(c.task||"rest")).join("\n"):"No workers. Use !civ recruit");
      }else if(args[1]==="build"){
        const job=enqueue(player,args[2]||"hut");
        player.sendMessage("§aQueued "+job.blueprintId+" at "+job.x+", "+job.y+", "+job.z);
      }else if(args[1]==="jobs"){
        const jobs=readJobs().filter(j=>j.owner===player.id);
        player.sendMessage(jobs.length?jobs.map(j=>j.id+" "+j.blueprintId+": "+j.status+" ("+j.progress+"/"+(Object.prototype.hasOwnProperty.call(BLUEPRINTS,j.blueprintId)?BLUEPRINTS[j.blueprintId].blocks.length:"?")+")"+(j.status==="blocked"?" — "+(typeof j.blockedReason==="string"?j.blockedReason:"Reason unavailable; inspect the site"):"")+(typeof j.waitReason==="string"?" — "+j.waitReason:"")).join("\n"):"No jobs");
      }else if(args[1]==="resume"){
        const job=resumeJob(player.id,args[2]);
        player.sendMessage("§aResumed "+job.id+". Clear the obstruction before work continues.");
      }else if(args[1]==="clearjobs"){
        player.sendMessage("§aCompleted jobs cleared: "+clearCompletedJobs(player.id));
      }else if(args[1]==="stock"){
        const r=resources(player.id);player.sendMessage("Wood: "+r.wood+" | Stone: "+r.stone);
      }else player.sendMessage("§6!civ found <name> | society | events | politics | government | laws | law | claim | land | economy | market | enterprise | trade | army | recruitarmy | doctrine | diplomacy | civs | propose | accept | reject | relations | breaktreaty | research | institution | technologies | focus | education | specialists | train | mentor | families | house | relative | heir | marry | succession | dynasty | start | recruit | crew | build hut | jobs | resume <job-id> | clearjobs | stock");
    }catch(e){
      try{if(player)player.sendMessage("§c"+String(e));}
      catch{console.warn("[ZERO Civ] command failed after player disconnected: "+String(e));}
    }
  });
}

system.afterEvents.scriptEventReceive.subscribe(event=>{
  if(event.id!=="zero:civ")return;
  const player=event.sourceEntity;
  if(!player||player.typeId!=="minecraft:player")return;
  dispatchCommand(player,"!civ "+event.message);
});
// Preserve chat convenience only on runtimes exposing the optional event.
const chat=world.beforeEvents.chatSend;
if(chat&&typeof chat.subscribe==="function")chat.subscribe(event=>{
  if(!/^!civ(?:\s|$)/.test(event.message))return;
  event.cancel=true;
  dispatchCommand(event.sender,event.message);
});
