import { world } from "@minecraft/server";
import { BLUEPRINTS } from "./blueprints.js";
const KEY="zero:civ:build_jobs";
const RESOURCE_KEY="zero:civ:resources";
export function readJobs() {
  const raw=world.getDynamicProperty(KEY);
  if(raw===undefined)return [];
  if(typeof raw!=="string")throw Error("Invalid construction queue type; existing jobs preserved");
  let data;
  try{data=JSON.parse(raw);}catch{throw Error("Construction queue unreadable; existing jobs preserved");}
  if(!Array.isArray(data))throw Error("Invalid construction queue; existing jobs preserved");
  const ids=new Set();
  for(const job of data){
    if(!job||["id","owner","blueprintId","dimension"].some(k=>typeof job[k]!=="string"||!job[k].length)||
       ["x","y","z","progress"].some(k=>!Number.isSafeInteger(job[k]))||job.progress<0||
       !["queued","waiting_workers","building","done","blocked"].includes(job.status)||ids.has(job.id))
      throw Error("Invalid construction job; existing jobs preserved");
    ids.add(job.id);
  }
  return data;
}
export function clearCompletedJobs(owner) {
  const jobs=readJobs();
  const remaining=jobs.filter(job=>job.owner!==owner||job.status!=="done");
  const removed=jobs.length-remaining.length;
  if(removed)saveJobs(remaining);
  return removed;
}
// Internal UTF-8 budgets leave room for runtime diagnostics on queued jobs.
function encodeJobs(jobs,limit=30000){
  const raw=JSON.stringify(jobs);
  let bytes=0;
  for(const char of raw){
    const cp=char.codePointAt(0);
    bytes+=cp<=0x7f?1:cp<=0x7ff?2:cp<=0xffff?3:4;
  }
  if(bytes>limit)throw Error("Construction storage budget exceeded; use !civ clearjobs");
  return raw;
}
export function saveJobs(jobs) {world.setDynamicProperty(KEY,encodeJobs(jobs));}
function readResourceMap(){
 const raw=world.getDynamicProperty(RESOURCE_KEY);
 if(raw===undefined)return {};
 if(typeof raw!=="string")throw Error("Invalid material storage type; existing stock preserved");
 let data;
 try{data=JSON.parse(raw);}catch{throw Error("Material storage unreadable; existing stock preserved");}
 if(!data||typeof data!=="object"||Array.isArray(data))throw Error("Invalid material storage; existing stock preserved");
 for(const stock of Object.values(data)){
  if(!stock||typeof stock!=="object"||Array.isArray(stock)||
     !["wood","stone"].every(k=>Number.isFinite(stock[k])&&stock[k]>=0))
   throw Error("Invalid material stock record; existing stock preserved");
 }
 return data;
}
export function resources(owner) {
  const data=readResourceMap();return Object.prototype.hasOwnProperty.call(data,owner)?data[owner]:{wood:0,stone:0};
}
export function grantStarterResources(player) {
  const all=readResourceMap();
  if(Object.prototype.hasOwnProperty.call(all,player.id)) return false;
  all[player.id]={wood:100,stone:50};
  world.setDynamicProperty(RESOURCE_KEY,JSON.stringify(all));
  return true;
}
export function enqueue(player,blueprintId) {
  const blueprint=Object.prototype.hasOwnProperty.call(BLUEPRINTS,blueprintId)?BLUEPRINTS[blueprintId]:null;
  if(!blueprint) throw Error("Unknown building");
  const jobs=readJobs();
  if(jobs.length>=30) throw Error("Construction queue full");
  const all=readResourceMap();
  const stock=all[player.id]||{wood:0,stone:0};
  for(const [key,cost] of Object.entries(blueprint.costs)) {
    if(!Number.isFinite(stock[key])||stock[key]<0) throw Error("Invalid building stock: "+key);
    if(stock[key]<cost) throw Error("Insufficient "+key);
  }
  const p=player.location;
  const x=Math.floor(p.x)+3,z=Math.floor(p.z)+3,y=Math.floor(p.y)-1;
  for(const job of jobs) if(job.dimension===player.dimension.id && Math.abs(job.x-x)<8 && Math.abs(job.z-z)<8) throw Error("Another job nearby");
  const job={id:Date.now().toString(36)+Math.floor(Math.random()*10000),owner:player.id,blueprintId,dimension:player.dimension.id,x,y,z,progress:0,status:"queued"};
  jobs.push(job);
  const encodedJobs=encodeJobs(jobs,24000);
  const previousResources=world.getDynamicProperty(RESOURCE_KEY);
  // Charge only after validation.
  for(const [key,cost] of Object.entries(blueprint.costs)) stock[key]-=cost;
  all[player.id]=stock;
  world.setDynamicProperty(RESOURCE_KEY,JSON.stringify(all));
  try{world.setDynamicProperty(KEY,encodedJobs);}
  catch(error){
    try{world.setDynamicProperty(RESOURCE_KEY,previousResources);}
    catch(rollbackError){
      console.warn("[ZERO Civ] material rollback failed: "+rollbackError);
      throw Error("Construction save and material refund failed; inspect world storage before retrying");
    }
    throw Error("Construction was not saved; materials restored: "+String(error));
  }
  return job;
}

export function resumeJob(owner,id) {
  if(typeof id!=="string"||!id.length)throw Error("Use !civ resume <job-id>");
  const jobs=readJobs();
  const job=jobs.find(j=>j.owner===owner&&j.id===id);
  if(!job)throw Error("Job not found");
  if(job.status!=="blocked")throw Error("Only blocked jobs can resume");
  if(!Object.prototype.hasOwnProperty.call(BLUEPRINTS,job.blueprintId))throw Error("Unknown building");
  if(job.progress>=BLUEPRINTS[job.blueprintId].blocks.length)throw Error("Invalid construction progress");
  delete job.blockedReason;
  job.status="queued";
  saveJobs(jobs);
  return job;
}
