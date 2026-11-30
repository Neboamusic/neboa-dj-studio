"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const S=require("../session-coach-core.js"),M=require("../session-coach-local-ai.cjs");
function report(){
 const a=new S.Analyzer({minBpm:130,maxBpm:160}),l=new Float32Array(S.RATE*60);
 for(let i=0;i<l.length;i++){const t=i/S.RATE;l[i]=(t<20?.6:.2)*Math.exp(-16*((t*142/60)%1))*Math.sin(2*Math.PI*62*t);}
 a.push(l);
 const r={...a.finish(),sourceMode:"synthetic",coachContext:{genre:"techno",goal:"bass",slot:"practice"},filename:"SECRET_FILENAME",marks:[{note:"SECRET_NOTE"}]};
 for(const f of r.findings){f.detail="SECRET_TEXT";f.exercise="SECRET_INJECTION";}
 return r;
}
test("optional model ranks only approved numeric-evidence tasks, never private text",async()=>{
 const calls=[],model="personal-test:local",digest="a".repeat(64);
 const result=await M.runCoach(report(),model,async(method,path,body)=>{
  calls.push(path);
  if(path==="/api/tags")return {models:[{name:model,size:123,digest}]};
  if(path==="/api/show")return {details:{format:"gguf"}};
  assert.ok(!JSON.stringify(body).includes("SECRET_"));
  const ids=body.format.properties.ids.items.enum;
  return {response:JSON.stringify({ids:ids.slice(0,body.format.properties.ids.minItems).reverse()})};
 });
 assert.deepEqual(calls,["/api/tags","/api/show","/api/generate"]);
 assert.equal(result.tasks.length,3);assert.equal(result.modelDigest,digest);
 assert.ok(!JSON.stringify(result).includes("SECRET_"));
});
test("local mentor rejects unknown/cloud models, remote metadata and hallucinated task IDs",async()=>{
 const r=report(),model="personal-test:local",digest="a".repeat(64);
 await assert.rejects(M.runCoach(r,"foo:cloud",async()=>{throw Error("must not call");}),/local model/);
 await assert.rejects(M.runCoach(r,model,async()=>({models:[]})),/not verified/);
 await assert.rejects(M.runCoach(r,model,async()=>({models:[{name:model,size:123,digest,remote_host:"remote"}]})),/not verified/);
 await assert.rejects(M.runCoach(r,model,async(m,p)=>p==="/api/tags"?{models:[{name:model,size:123,digest}]}:p==="/api/show"?{details:{format:"gguf"}}:{response:'{"ids":[999,998,997]}'}),/output rejected/);
});
