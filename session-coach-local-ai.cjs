#!/usr/bin/env node
"use strict";
// Opt-in local Ollama prioritization. No downloads, cloud URLs, arbitrary prompts,
// free-form model output or audio. A local daemon is a separate trust boundary.
const http=require("node:http"),fs=require("node:fs/promises");
const S=require("./session-coach-core.js");
const MAX=16*1024*1024;
const finite=(x,a,b)=>typeof x==="number"&&Number.isFinite(x)&&x>=a&&x<=b;
function modelName(name){
  if(typeof name!=="string"||name.length>100||!/^[a-zA-Z0-9][a-zA-Z0-9_.\/-]*:[a-zA-Z0-9_.-]+$/.test(name)||/cloud|https?:|@/i.test(name))throw Error("Choose an exact installed local model tag, not a cloud model.");
  return name;
}
function cleanReport(r){
  if(!r||r.schema!==S.SCHEMA||r.analysisRateHz!==S.RATE||r.analysisRevision!==S.ANALYSIS_REVISION||r.windowSec!==20||!finite(r.durationSec,10,86400)||!Array.isArray(r.timeline)||!r.timeline.length||r.timeline.length>4320||!Array.isArray(r.findings)||r.findings.length>22000)throw Error("Incompatible analysis report.");
  let last=0;
  const timeline=r.timeline.map(w=>{
    if(!w||!finite(w.startSec,0,r.durationSec)||!finite(w.endSec,w.startSec,r.durationSec)||w.endSec<=w.startSec||w.endSec-w.startSec>20.01||Math.abs(last-w.startSec)>.01||!finite(w.rmsDbfs,-200,200)||!finite(w.samplePeakDbfs,-200,200)||!finite(w.nearFullScalePct,0,100)||!(w.lowBandRatio===null||finite(w.lowBandRatio,0,1))||!(w.bpm===null||finite(w.bpm,50,220))||!(w.regularity===null||finite(w.regularity,0,1)))throw Error("Invalid numeric window.");
    last=w.endSec;return {startSec:w.startSec,endSec:w.endSec,rmsDbfs:w.rmsDbfs,samplePeakDbfs:w.samplePeakDbfs,nearFullScalePct:w.nearFullScalePct,lowBandRatio:w.lowBandRatio,bpm:w.bpm,regularity:w.regularity};
  });
  if(Math.abs(last-r.durationSec)>.01)throw Error("Inconsistent report duration.");
  const findings=r.findings.filter(f=>f&&["level","energy","bass","tempo","pulse"].includes(f.kind)&&finite(f.startSec,0,r.durationSec)&&finite(f.endSec,f.startSec,r.durationSec)&&f.endSec>f.startSec&&f.endSec-f.startSec<=40.02).map(f=>({kind:f.kind,startSec:f.startSec,endSec:f.endSec,detail:"",exercise:""}));
  const context=S.coachContext(r.coachContext||{});
  return {durationSec:r.durationSec,sourceMode:["recording","synthetic"].includes(r.sourceMode)?r.sourceMode:undefined,analysisRevision:S.ANALYSIS_REVISION,coachContext:context,timeline,findings};
}
function optionsFor(report){return S.localOptionsFor(cleanReport(report));}
function localRequest(method,path,body){
  if(!["/api/tags","/api/show","/api/generate"].includes(path))return Promise.reject(Error("Unsupported local API path."));
  return new Promise((resolve,reject)=>{
    const data=body===undefined?null:Buffer.from(JSON.stringify(body));
    const req=http.request({hostname:"127.0.0.1",port:11434,path,method,headers:data?{"Content-Type":"application/json","Content-Length":data.length}:{}},res=>{
      if(res.statusCode!==200){res.resume();reject(Error("Local Ollama HTTP "+res.statusCode));return;}
      let size=0;const chunks=[];res.on("data",b=>{size+=b.length;if(size>MAX){req.destroy(Error("Local response too large."));return;}chunks.push(b);});
      res.on("end",()=>{try{resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));}catch(e){reject(Error("Invalid local JSON response."));}});
      res.on("error",reject);
    });
    const timer=setTimeout(()=>req.destroy(Error("Local model timeout.")),120000);req.on("close",()=>clearTimeout(timer));req.on("error",reject);
    req.end(data||undefined);
  });
}
async function runCoach(report,model,request=localRequest){
  model=modelName(model);
  const pack=optionsFor(report);
  const tags=await request("GET","/api/tags");
  const entry=Array.isArray(tags?.models)?tags.models.find(m=>m.name===model||m.model===model):null;
  if(!entry||!finite(entry.size,1,1e15)||typeof entry.digest!=="string"||!/^(?:sha256:)?[0-9a-f]{64}$/i.test(entry.digest)||entry.remote_host||entry.remote_model)throw Error("Model is not verified as installed locally. Nothing was downloaded.");
  const show=await request("POST","/api/show",{model});
  if(!show||show.remote_host||show.remote_model||typeof show.details?.format!=="string"||!/^(gguf|safetensors)$/i.test(show.details.format))throw Error("Model is not verified as a local weights format.");
  const ids=pack.options.map(x=>x.id);
  const n=Math.min(3,ids.length);
  const result=await request("POST","/api/generate",{model,stream:false,format:{type:"object",properties:{ids:{type:"array",items:{type:"integer",enum:ids},minItems:n,maxItems:n,uniqueItems:true}},required:["ids"],additionalProperties:false},options:{temperature:0,num_predict:160},prompt:"Rank exactly "+n+" practice task IDs for the declared techno/tech house objective. Use only these options. Return JSON with ids, no text or new claims. "+JSON.stringify(pack)});
  let parsed;
  try{parsed=JSON.parse(result.response);}catch(e){throw Error("Model did not return valid task IDs.");}
  if(!parsed||Object.keys(parsed).length!==1||!Array.isArray(parsed.ids)||parsed.ids.length!==n||new Set(parsed.ids).size!==n||parsed.ids.some(id=>!ids.includes(id)))throw Error("Model output rejected: only allowed unique task IDs accepted.");
  return {schema:"neboa-local-mentor/1",model,modelDigest:entry.digest,evidenceKey:require("node:crypto").createHash("sha256").update(JSON.stringify(pack)).digest("hex"),ids:parsed.ids,context:pack.context,sourceMode:pack.sourceMode,tasks:parsed.ids.map(id=>pack.options.find(x=>x.id===id)),limitations:"Model ranks predefined evidence-linked tasks only. No generated audio claims, artistic grade, tracks or timestamps beyond the report."};
}
async function main(){
  const [file,flag,model,confirm,...rest]=process.argv.slice(2);
  if(!file||file==="--help"){console.log("node session-coach-local-ai.cjs report.json --model exact-local-tag:version --offline-confirmed\nRequires an already running personal Ollama on 127.0.0.1:11434 with cloud features disabled. No model downloads. Outputs an evidence-constrained JSON practice plan.");return;}
  if(flag!=="--model"||confirm!=="--offline-confirmed"||rest.length)throw Error("Explicit model and offline confirmation required.");
  const stat=await fs.stat(file);if(!stat.isFile()||stat.size>MAX)throw Error("Select a local JSON report up to 16 MiB.");
  const r=JSON.parse(await fs.readFile(file,"utf8"));
  console.log(JSON.stringify(await runCoach(r,model),null,2));
}
if(require.main===module)main().catch(e=>{console.error("Local mentor:",e.message);process.exitCode=1;});
module.exports={cleanReport,optionsFor,runCoach,modelName};
