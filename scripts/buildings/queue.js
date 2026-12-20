import { world } from "@minecraft/server";
import { BLUEPRINTS } from "./blueprints.js";
const KEY="zero:civ:build_jobs";
const RESOURCE_KEY="zero:civ:resources";

function validateJobs(data){
  if(!Array.isArray(data))throw Error("Invalid construction queue; existing jobs preserved");
  const ids=new Set();
  for(const job of data){
    if(!job||["id","owner","blueprintId","dimension"].some(k=>typeof job[k]!=="string"||!job[k].length)||
       ["x","y","z","progress"].some(k=>!Number.isSafeInteger(job[k]))||job.progress<0||
       !["queued","waiting_workers","building","done","blocked"].includes(job.status)||ids.has(job.id))
      throw Error("Invalid construction job; existing jobs preserved");
    ids.add(job.id);
  }
}
const JOURNAL_KEY="zero:civ:build_pending";
function recoverPendingBuild(){
  const raw=world.getDynamicProperty(JOURNAL_KEY);
  if(raw===undefined)return;
  if(typeof raw!=="string")throw Error("Invalid construction journal type; storage preserved");
  let pending;
  try{pending=JSON.parse(raw);}catch{throw Error("Construction journal unreadable; storage preserved");}
  if(!pending||typeof pending.id!=="string"||!pending.id||
     !(pending.previousResources===null||typeof pending.previousResources==="string"))
    throw Error("Invalid construction journal; storage preserved");
  if(pending.previousResources!==null){
    let snapshot;
    try{snapshot=JSON.parse(pending.previousResources);}catch{throw Error("Invalid material snapshot; storage preserved");}
    if(!snapshot||typeof snapshot!=="object"||Array.isArray(snapshot)||
       Object.values(snapshot).some(stock=>!stock||typeof stock!=="object"||Array.isArray(stock)||
         !["wood","stone"].every(key=>Number.isFinite(stock[key])&&stock[key]>=0)))
      throw Error("Invalid material snapshot; storage preserved");
  }
  const queueRaw=world.getDynamicProperty(KEY);
  if(queueRaw!==undefined&&typeof queueRaw!=="string")throw Error("Invalid recovery queue type; storage preserved");
  let jobs;
  try{jobs=queueRaw===undefined?[]:JSON.parse(queueRaw);}catch{throw Error("Cannot recover construction with unreadable queue");}
  validateJobs(jobs);
  if(!jobs.some(job=>job&&job.id===pending.id)){
    const previous=pending.previousResources===null?undefined:pending.previousResources;
    if(world.getDynamicProperty(RESOURCE_KEY)!==previous)
      world.setDynamicProperty(RESOURCE_KEY,previous);
  }
  world.setDynamicProperty(JOURNAL_KEY,undefined);
}

export function readJobs() {
  recoverPendingBuild();
  const raw=world.getDynamicProperty(KEY);
  if(raw===undefined)return [];
  if(typeof raw!=="string")throw Error("Invalid construction queue type; existing jobs preserved");
  let data;
  try{data=JSON.parse(raw);}catch{throw Error("Construction queue unreadable; existing jobs preserved");}
  validateJobs(data);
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
 recoverPendingBuild();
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
function nextJobId(jobs){
  const used=new Set(jobs.map(job=>job.id));
  const base=Date.now().toString(36)+"-"+Math.floor(Math.random()*10000).toString(36);
  let id=base,suffix=0;
  while(used.has(id))id=base+"-"+(++suffix).toString(36);
  return id;
}
export function enqueue(player,blueprintId) {
  const blueprint=Object.prototype.hasOwnProperty.call(BLUEPRINTS,blueprintId)?BLUEPRINTS[blueprintId]:null;
  if(!blueprint) throw Error("Unknown building");
  if(!blueprint.costs||typeof blueprint.costs!=="object"||Array.isArray(blueprint.costs)||
     Object.entries(blueprint.costs).some(([key,cost])=>!["wood","stone"].includes(key)||!Number.isSafeInteger(cost)||cost<0))
    throw Error("Invalid building material costs");
  const jobs=readJobs();
  if(jobs.length>=30){
    const own=jobs.filter(job=>job.owner===player.id);
    const completed=own.filter(job=>job.status==="done").length;
    throw Error("World construction queue full ("+jobs.length+"/30). Your jobs: "+own.length+
      "; your completed jobs: "+completed+(completed?". Use !civ clearjobs to free them.":". Wait for space; completed records must be cleared by their owners."));
  }
  const all=readResourceMap();
  const stock=all[player.id]||{wood:0,stone:0};
  for(const [key,cost] of Object.entries(blueprint.costs)) {
    if(!Number.isFinite(stock[key])||stock[key]<0) throw Error("Invalid building stock: "+key);
    if(stock[key]<cost) throw Error("Insufficient "+key);
  }
  const p=player.location;
  if(!p||!["x","y","z"].every(key=>Number.isFinite(p[key])))
    throw Error("Player position unavailable; try building again");
  const x=Math.floor(p.x)+3,z=Math.floor(p.z)+3,y=Math.floor(p.y)-1;
  if(![x,y,z].every(Number.isSafeInteger))
    throw Error("Invalid construction coordinates");
  if(!player.dimension||typeof player.dimension.id!=="string"||!player.dimension.id.length)
    throw Error("Player dimension unavailable; try building again");
  if(!Array.isArray(blueprint.blocks)||!blueprint.blocks.length)
    throw Error("Building blueprint has no blocks");
  let height;
  try{height=player.dimension.heightRange;}catch{throw Error("Dimension height unavailable; try building again");}
  if(!height||!Number.isSafeInteger(height.min)||!Number.isSafeInteger(height.max)||height.min>=height.max)
    throw Error("Dimension height unavailable; try building again");
  for(const block of blueprint.blocks){
    if(!block||!["x","y","z"].every(key=>Number.isSafeInteger(block[key]))||
       ![x+block.x,y+block.y,z+block.z].every(Number.isSafeInteger)||
       typeof block.type!=="string"||!block.type.length)
      throw Error("Invalid building blueprint coordinates or block type");
    if(y+block.y<height.min||y+block.y>=height.max)
      throw Error("Building exceeds dimension height; choose a different elevation");
  }
  for(const job of jobs) if(job.dimension===player.dimension.id && Math.abs(job.x-x)<8 && Math.abs(job.z-z)<8) throw Error("Another job nearby");
  const job={id:nextJobId(jobs),owner:player.id,blueprintId,dimension:player.dimension.id,x,y,z,progress:0,status:"queued"};
  jobs.push(job);
  const encodedJobs=encodeJobs(jobs,24000);
  const previousResources=world.getDynamicProperty(RESOURCE_KEY);
  // Charge only after validation.
  for(const [key,cost] of Object.entries(blueprint.costs)) stock[key]-=cost;
  all[player.id]=stock;
  world.setDynamicProperty(JOURNAL_KEY,JSON.stringify({id:job.id,previousResources:previousResources??null}));
  try{
    world.setDynamicProperty(RESOURCE_KEY,JSON.stringify(all));
    world.setDynamicProperty(KEY,encodedJobs);
  }catch(error){
    try{recoverPendingBuild();}
    catch{throw Error("Construction interrupted; recovery pending before further storage access");}
    throw Error("Construction was not saved; materials restored: "+String(error));
  }
  // If cleanup fails, the saved job identifies this as a committed operation.
  world.setDynamicProperty(JOURNAL_KEY,undefined);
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
