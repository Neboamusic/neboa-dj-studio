"use strict";
// Original synthetic signals only. No audio files, services or private data.
const {Analyzer,RATE,GENRES,ANALYSIS_REVISION,COACH_REVISION,buildCoachPlan}=require("../session-coach-core.js");
const rows=[];
for(const [genre,tempos] of [["techno",[134,142,150]],["tech-house",[122,126,132]]]){
  for(const reference of tempos){
    const a=new Analyzer(GENRES[genre]),signal=new Float32Array(RATE*20);
    for(let i=0;i<signal.length;i++){const t=i/RATE;signal[i]=.6*Math.exp(-16*((t*reference/60)%1))*Math.sin(2*Math.PI*62*t);}
    a.push(signal);const r=a.finish(),estimated=r.summary.bpm,error=estimated===null?null:Math.abs(estimated-reference);
    rows.push({fixture:"synthetic-tone-bursts",profile:genre,referenceBpm:reference,estimatedBpm:estimated,absoluteErrorBpm:error===null?null:Number(error.toFixed(2)),passed:error!==null&&error<=1.5});
  }
}
for(const frequency of [23,37,55,62,65,100,110,125,137,440]){
  const a=new Analyzer(GENRES.techno),signal=new Float32Array(RATE*40);
  for(let i=0;i<signal.length;i++)signal[i]=.2*Math.sin(2*Math.PI*frequency*i/RATE);
  a.push(signal);const r=a.finish();
  rows.push({fixture:"stationary-sine",frequencyHz:frequency,referenceBpm:null,estimatedBpm:r.summary.bpm,passed:r.timeline.every(w=>w.bpm===null)});
}
const a=new Analyzer(GENRES["tech-house"]);
for(let second=0;second<40;second++){
  const signal=new Float32Array(RATE);
  for(let i=0;i<RATE;i++){const t=second+i/RATE;signal[i]=(second<20?.6:.15)*Math.exp(-16*((t*128/60)%1))*Math.sin(2*Math.PI*62*t);}
  a.push(signal);
}
const r=a.finish(),techno=buildCoachPlan(r,{genre:"techno",slot:"peak"}),house=buildCoachPlan(r,{genre:"tech-house",slot:"warmup"});
rows.push({fixture:"coaching-differentiation",passed:techno.tasks[0]?.type==="measured"&&house.tasks[0]?.type==="measured"&&techno.tasks[0].title!==house.tasks[0].title&&techno.tasks[0].startSec===house.tasks[0].startSec&&techno.tasks[0].endSec===house.tasks[0].endSec});
// Independently specified synthetic gain-step locations, not track transitions.
for(const [profile,bpm] of [["techno",142],["tech-house",128]]){
  const analyzer=new Analyzer(GENRES[profile]),expected=[20,40,60],gains=[.55,.14,.56,.14];
  for(let second=0;second<80;second++){
    const signal=new Float32Array(RATE);
    for(let i=0;i<RATE;i++){const t=second+i/RATE;signal[i]=gains[Math.floor(second/20)]*Math.exp(-16*((t*bpm/60)%1))*Math.sin(2*Math.PI*62*t);}
    analyzer.push(signal);
  }
  const candidates=analyzer.finish().structure.changes.map(x=>x.second),matched=new Set();
  for(const time of candidates){const index=expected.findIndex((e,i)=>!matched.has(i)&&Math.abs(time-e)<=2);if(index>=0)matched.add(index);}
  rows.push({fixture:"synthetic-gain-step-candidates",profile,expected,candidates,toleranceSec:2,precision:candidates.length?matched.size/candidates.length:0,recall:matched.size/expected.length,passed:matched.size===expected.length&&candidates.length===expected.length});
}
console.log(JSON.stringify({dsp:ANALYSIS_REVISION,coach:COACH_REVISION,scope:"synthetic regression, not real-set accuracy",passed:rows.filter(r=>r.passed).length,total:rows.length,rows},null,2));
if(rows.some(r=>!r.passed))process.exitCode=1;
