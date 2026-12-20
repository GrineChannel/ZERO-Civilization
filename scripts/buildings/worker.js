import {world} from "@minecraft/server";
import {BLUEPRINTS} from "./blueprints.js";
import {readJobs,saveJobs} from "./queue.js";
import {assignCrews,finishWork} from "../workers/crews.js";
// Virtual crews assign themselves to player-owned jobs and rest when exhausted.
// Physical NPCs, logistics and navigation are not implemented yet.
export function processConstruction(){
  let jobs;
  try{jobs=readJobs();}catch(e){console.warn("[ZERO Civ] construction queue: "+e);return;}
  let changed=false;
  const wait=(job,reason)=>{if(job.waitReason!==reason){job.waitReason=reason;changed=true;}};
  const ready=new Map();
  for(const job of jobs){
    if(job.status==="done"||job.status==="blocked")continue;
    const blueprint=Object.prototype.hasOwnProperty.call(BLUEPRINTS,job.blueprintId)?BLUEPRINTS[job.blueprintId]:null;
    if(!blueprint){job.blockedReason="Unknown blueprint";job.status="blocked";changed=true;continue;}
    const next=blueprint.blocks[job.progress];
    if(!next){job.status="done";changed=true;continue;}
    let block;
    try{const dimension=world.getDimension(job.dimension);block=dimension.getBlock({x:job.x+next.x,y:job.y+next.y,z:job.z+next.z});}catch{wait(job,"Block unavailable; approach the site and check world bounds");continue;}
    if(!block){wait(job,"Block unavailable; approach the site and check world bounds");continue;}
    try{
    const isAir=block.isAir,isLiquid=block.isLiquid,typeId=block.typeId;
    if(job.waitReason){delete job.waitReason;changed=true;}
    if(!isAir && !isLiquid && typeId!==next.type){job.blockedReason="Obstruction "+typeId+" at "+(job.x+next.x)+", "+(job.y+next.y)+", "+(job.z+next.z);job.status="blocked";changed=true;continue;}
    // Reconcile one already-matching block per job per update.
    // A prior placement may have succeeded before queue persistence failed.
    if(typeId===next.type){
      job.progress++;
      job.status=job.progress>=blueprint.blocks.length?"done":"building";
      changed=true;
      continue;
    }
    ready.set(job.id,{block,next});
    }catch{wait(job,"Block unavailable; approach the site and check world bounds");continue;}
  }
  let crews;
  try{crews=assignCrews(jobs.filter(job=>ready.has(job.id)));}catch(e){
    console.warn("[ZERO Civ] crews: "+e);
    if(changed)saveJobs(jobs);
    return;
  }
  for(const job of jobs){
    const entry=ready.get(job.id);
    if(!entry)continue;
    const {block,next}=entry;
    const blueprint=BLUEPRINTS[job.blueprintId];
    const worker=crews.find(c=>c.owner===job.owner && c.task===job.id && c.energy>=25);
    if(!worker){if(job.waitReason){delete job.waitReason;changed=true;}if(job.status!=="waiting_workers"){job.status="waiting_workers";changed=true;}continue;}
    try{
      block.setType(next.type);
    }catch(e){
      job.status="blocked";
      job.blockedReason="Placement failed for "+next.type+" at "+(job.x+next.x)+", "+(job.y+next.y)+", "+(job.z+next.z)+"; inspect site then use !civ resume "+job.id;
      changed=true;
      console.warn("[ZERO Civ] placement: "+e);
      continue;
    }
    job.progress++;
    job.status=job.progress>=blueprint.blocks.length?"done":"building";
    changed=true;
    try{finishWork(crews,worker.id,job.status==="done");}
    catch(e){console.warn("[ZERO Civ] crew accounting after placement: "+e);}
  }
  if(changed)saveJobs(jobs);
}
