import {world} from "@minecraft/server";
const KEY="zero:civ:crews";
export function getCrews() {
  const raw=world.getDynamicProperty(KEY);
  if(raw===undefined)return [];
  if(typeof raw!=="string")throw Error("Invalid crew storage type; existing crews preserved");
  let crews;
  try{crews=JSON.parse(raw);}catch{throw Error("Crew data unreadable; existing crews preserved");}
  if(!Array.isArray(crews))throw Error("Invalid crew data; existing crews preserved");
  const ids=new Set();
  for(const c of crews){
    if(!c||!Number.isSafeInteger(c.id)||c.id<1||c.id>=Number.MAX_SAFE_INTEGER||ids.has(c.id)||
       typeof c.owner!=="string"||!c.owner.length||c.role!=="builder"||
       !Number.isInteger(c.skill)||c.skill<1||c.skill>10||
       !Number.isSafeInteger(c.xp)||c.xp<0||
       !Number.isFinite(c.energy)||c.energy<0||c.energy>100||
       !(c.task===null||(typeof c.task==="string"&&c.task.length>0)))
      throw Error("Invalid crew record; existing crews preserved");
    ids.add(c.id);
  }
  return crews;
}
function save(crews){world.setDynamicProperty(KEY,JSON.stringify(crews));}
export function recruit(player) {
  const crews=getCrews();
  const own=crews.filter(c=>c.owner===player.id);
  if(own.length>=8) throw Error("Crew limit: 8");
  const id=crews.reduce((n,c)=>Math.max(n,c.id),0)+1;
  const crew={id,owner:player.id,role:"builder",skill:1,xp:0,energy:100,task:null};
  crews.push(crew);save(crews);return crew;
}
export function crewStatus(owner){
  return getCrews().filter(c=>c.owner===owner);
}
// Autonomous job assignment and rest: virtual workforce only.
export function assignCrews(jobs) {
  const crews=getCrews();let changed=false;
  // Group active jobs once per update, preserving queue order.
  const available=new Map();
  for(const job of jobs){
    if(job.status==="done"||job.status==="blocked")continue;
    let queue=available.get(job.owner);
    if(!queue){queue={jobs:[],cursor:0};available.set(job.owner,queue);}
    queue.jobs.push(job);
  }
  for(const c of crews) {
    if(c.energy<25){c.energy=Math.min(100,c.energy+15);c.task=null;changed=true;continue;}
    const queue=available.get(c.owner);
    const target=queue&&queue.jobs[queue.cursor];
    if(target)queue.cursor++;
    const task=target?target.id:null;
    if(c.task!==task){c.task=task;changed=true;}
    if(!target&&c.energy<100){c.energy=Math.min(100,c.energy+10);changed=true;}
  }
  if(changed) save(crews);
  return crews;
}
export function finishWork(crews,crewId,completed=false) {
  const c=crews.find(c=>c.id===crewId);
  if(!c)return;
  if(completed)c.task=null;
  c.energy=Math.max(0,c.energy-4);
  c.xp++;
  if(c.xp>=c.skill*30 && c.skill<10){c.xp=0;c.skill++;}
  save(crews);
}
