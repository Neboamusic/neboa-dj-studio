"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {spawnSync}=require("node:child_process");
const {Analyzer,PeakEnvelope,RATE,SCHEMA,ANALYSIS_REVISION,settings,practiceCSV,GENRES,coachContext,phraseRange,buildCoachPlan,coachBrief,findingAdvice,mapTime,mapEntries,parseMapTSV,exportMap,importMap,mapRelation,mapTransition,mapCandidates,MINUTE_REVISION,minuteReviews,minuteReport,minuteTime,retakeCompare,retakeText,STRUCTURE_REVISION,structuralChanges,pulsePhase,validateStructure,decodePcm16kWav}=require("../session-coach-core.js");
const root=path.resolve(__dirname,"..");
const read=name=>fs.readFileSync(path.join(root,name),"utf8");
function synthetic(seconds,profile){
  const analyzer=new Analyzer({minBpm:125,maxBpm:165});
  for(let second=0;second<seconds;second++){
    const a=new Float32Array(RATE),b=new Float32Array(RATE);
    for(let i=0;i<RATE;i++){
      const t=second+i/RATE,{gain,bpm,frequency,right=1}=profile(t);
      const pulse=(t*bpm/60)%1;
      a[i]=gain*Math.exp(-16*pulse)*Math.sin(2*Math.PI*frequency*t);b[i]=a[i]*right;
    }
    analyzer.push(a,b);
  }
  return analyzer.finish();
}
test("steady synthetic techno pulse is recovered without invented track names",()=>{
  const r=synthetic(40,()=>({gain:.65,bpm:142,frequency:65}));
  assert.equal(r.schema,SCHEMA);assert.equal(r.durationSec,40);
  assert.equal(r.timeline.length,2);
  assert.ok(Math.abs(r.summary.bpm-142)<1.5,JSON.stringify(r.summary));
  assert.ok(r.summary.pulseRegularity>.5);assert.equal(r.summary.tempoCoveragePct,100);
  assert.ok(r.summary.rmsDbfs<0);assert.ok(r.summary.samplePeakDbfs<0);
  assert.equal(r.summary.stereoBalanceDb,0);
  assert.equal(r.summary.nearFullScalePct,0);assert.equal(r.findings.length,0);
  assert.ok(!JSON.stringify(r).includes("path"));
});
test("large level and bass changes are review hypotheses and time-bounded",()=>{
  const r=synthetic(60,t=>({gain:t<20?.75:.18,bpm:142,frequency:t<40?50:1800}));
  assert.ok(r.findings.some(f=>f.kind==="energy"&&f.startSec===0&&f.endSec===40));
  assert.ok(r.findings.some(f=>f.kind==="bass"&&f.startSec===20&&f.endSec===60));
  for(const f of r.findings){assert.ok(f.startSec>=0&&f.endSec<=r.durationSec);assert.ok(f.exercise.length>5);}
  assert.ok(r.exercises.length>0);
});
test("tempo changes are flagged, not asserted to be beatmatching failure",()=>{
  // Reset burst phase at the transition.
  const r=synthetic(40,t=>({gain:.7,bpm:t<20?134:152,frequency:65}));
  assert.ok(r.findings.some(f=>f.kind==="tempo"),JSON.stringify(r.timeline));
  assert.ok(r.limitations.some(x=>x.includes("fase entre decks")));
});
test("silence is unknown and never invents BPM",()=>{
  const a=new Analyzer();a.push(new Float32Array(RATE*20));const r=a.finish();
  assert.equal(r.summary.bpm,null);assert.equal(r.summary.pulseRegularity,null);
  assert.equal(r.summary.tempoCoveragePct,null);assert.equal(r.timeline[0].lowBandRatio,null);
  assert.equal(r.findings.length,0);
});
test("continuous tones do not alias into a musical tempo in consecutive windows",()=>{
  for(const frequency of [23,37,55,62,65,100,110,125,137,440]){
    const a=new Analyzer({minBpm:130,maxBpm:160}),l=new Float32Array(RATE*40);
    for(let i=0;i<l.length;i++)l[i]=.2*Math.sin(2*Math.PI*frequency*i/RATE);
    a.push(l);const r=a.finish();
    assert.equal(r.analysisRevision,ANALYSIS_REVISION);
    assert.ok(r.timeline.every(w=>w.bpm===null&&w.regularity===null),frequency+" Hz: "+JSON.stringify(r.timeline));
    assert.equal(r.summary.bpm,null);
  }
});
test("near-scale and stereo imbalance are measured, without modifying samples",()=>{
  const a=new Analyzer(),l=new Float32Array(RATE*20).fill(1),r=new Float32Array(l.length).fill(.5);
  a.push(l,r);const data=a.finish();
  assert.equal(data.summary.samplePeakDbfs,0);assert.equal(data.summary.nearFullScalePct,50);
  assert.ok(Math.abs(data.summary.stereoBalanceDb-6.02)<.02);
  assert.ok(data.findings.some(f=>f.kind==="level"));
  assert.equal(l[100],1);assert.equal(r[100],.5);
});
test("chunked and whole-buffer analysis are identical",()=>{
  const l=new Float32Array(RATE*21+123);
  for(let i=0;i<l.length;i++)l[i]=.5*Math.exp(-((i/RATE*140/60)%1)*12)*Math.sin(2*Math.PI*55*i/RATE);
  const a=new Analyzer(),b=new Analyzer();a.push(l);
  for(let i=0;i<l.length;i+=1543)b.push(l.subarray(i,i+1543));
  assert.deepEqual(a.finish(),b.finish());
});
test("invalid settings and PCM are refused",()=>{
  assert.throws(()=>settings({minBpm:170,maxBpm:140}));
  assert.throws(()=>settings({minBpm:NaN,maxBpm:145}));
  assert.throws(()=>new Analyzer().finish());
  assert.throws(()=>new Analyzer().push(new Float32Array([NaN])));
  assert.throws(()=>new Analyzer().push(new Float32Array(2),new Float32Array(3)));
});
test("public page links, CSP, UI IDs and local scripts are intact",()=>{
  const html=read("session-coach.html"),ui=read("session-coach-ui.js");
  const ids=new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g),m=>m[1]));
  for(const m of ui.matchAll(/\$\("([^"]+)"\)/g))assert.ok(ids.has(m[1]),m[1]);
  assert.match(html,/connect-src 'none'/);
  assert.ok(!/https?:\/\/[^"]+\.js/.test(html));assert.ok(!/\bfetch\(|\blocalStorage\b|\binnerHTML\b/.test(ui.replace(/\/\/.*$/gm,"")));
  assert.ok(read("index.html").includes('href="session-coach.html"'));
  for(const m of html.matchAll(/<script[^>]+src="([^"]+)"/g))assert.ok(fs.existsSync(path.join(root,m[1])));
});
test("CLI streams real FFmpeg-decoded synthetic WAV without overwriting",async(t)=>{
  if(spawnSync("ffmpeg",["-version"]).status!==0){t.skip("FFmpeg not installed");return;}
  const dir=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"neboa-coach-"));
  try{
    const file=path.join(dir,"synthetic.wav");
    const result=spawnSync("ffmpeg",["-nostdin","-v","error","-f","lavfi","-i","sine=frequency=110:sample_rate=16000:duration=41","-c:a","pcm_s16le",file]);
    assert.equal(result.status,0,String(result.stderr));const before=fs.readFileSync(file);
    const out=spawnSync(process.execPath,[path.join(root,"session-coach-cli.js"),file,"125","165"],{encoding:"utf8"});
    assert.equal(out.status,0,out.stderr);const report=JSON.parse(out.stdout);
    assert.ok(Math.abs(report.durationSec-41)<.01);assert.equal(report.summary.bpm,null);assert.ok(report.timeline.every(w=>w.bpm===null));assert.equal(report.analysisRevision,ANALYSIS_REVISION);assert.equal(report.analysisMode,"ffmpeg");assert.equal(report.sourceMode,"recording");assert.equal(report.waveform.length,410);assert.equal(report.waveformBinSec,.1);assert.ok(Math.max(...report.waveform)>0);
    assert.deepEqual(fs.readFileSync(file),before);
    assert.ok(!out.stdout.includes(dir));
    const themed=spawnSync(process.execPath,[path.join(root,"session-coach-cli.js"),file,"--profile","tech-house","--slot","warmup","--goal","bass"],{encoding:"utf8"});
    assert.equal(themed.status,0,themed.stderr);const tr=JSON.parse(themed.stdout);
    assert.deepEqual(tr.settings,{minBpm:118,maxBpm:138});assert.deepEqual(tr.coachContext,{genre:"tech-house",slot:"warmup",goal:"bass"});
    const minute=spawnSync(process.execPath,[path.join(root,"session-coach-cli.js"),file,"--profile","tech-house","--goal","bass","--minute-report"],{encoding:"utf8"});
    assert.equal(minute.status,0,minute.stderr);assert.match(minute.stdout,/MINUTO 1/);assert.match(minute.stdout,/Relevo de bassline/);assert.ok(!minute.stdout.includes(file));
    const loud=spawnSync(process.execPath,[path.join(root,"session-coach-cli.js"),file,"--profile","tech-house","--loudness"],{encoding:"utf8"});
    assert.equal(loud.status,0,loud.stderr);
    const original=JSON.parse(loud.stdout).originalLoudness;
    assert.equal(original.revision,"ffmpeg-ebur128-v1");assert.ok(Number.isFinite(original.truePeakDbtp));assert.ok(Number.isFinite(original.integratedLufs));
    const loudness=require("../session-coach-cli.js");
    assert.throws(()=>loudness.parseLoudness("malformed"));
    assert.throws(()=>SessionCoachTestLoudnessInvalid());
    function SessionCoachTestLoudnessInvalid(){return require("../session-coach-core.js").validateLoudness({revision:"ffmpeg-ebur128-v1",integratedLufs:"not number",rangeLu:0,truePeakDbtp:0});}
    const bad=spawnSync(process.execPath,[path.join(root,"session-coach-cli.js"),path.join(dir,"missing.wav")],{encoding:"utf8"});
    assert.notEqual(bad.status,0);assert.equal(bad.stdout,"");
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test("sub-millisecond tail stays positive and importable",()=>{
  const a=new Analyzer();a.push(new Float32Array(RATE*20+1));const r=a.finish();
  assert.ok(r.timeline[1].endSec>r.timeline[1].startSec);
  assert.equal(r.timeline[1].endSec,r.durationSec);
});


test("streaming peak envelope coarsens deterministically and preserves peaks and final partial bin",()=>{
  const e=new PeakEnvelope();
  // Compact 2400 0.1 s bins; sample count is intentionally not tied to push chunk size.
  const n=RATE*240;
  for(let i=0;i<n;i++)e.push(i===12?.93:i===1601?.72:.1);
  let r=e.finish();assert.equal(r.waveformBinSec,.2);assert.equal(r.waveform.length,1200);assert.equal(r.waveform[0],.93);
  e.push(.77);r=e.finish();assert.equal(r.waveform.length,1201);assert.equal(r.waveform.at(-1),.77);
  assert.ok(r.waveform.length<=2400);
});

test("CSV exports measured data and review state and neutralizes spreadsheet formulas",()=>{
  const r={timeline:[{startSec:0,endSec:20,rmsDbfs:-12,lowBandRatio:.25,bpm:142,regularity:.8,samplePeakDbfs:-1,nearFullScalePct:0}],findings:[{startSec:0,endSec:20,kind:"energy",detail:'=HYPERLINK("https://example.invalid")',exercise:"Listen"}]};
  const csv=practiceCSV(r,[{second:5,note:"  +1+1"},{second:8,note:"Hello, DJ"}],[0]);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes('"window","0","20"'));
  assert.ok(csv.includes('"yes"'));
  assert.ok(csv.includes('"\'=HYPERLINK('));
  assert.ok(csv.includes('"\'  +1+1"'));
  assert.ok(csv.includes('"Hello, DJ"'));
  assert.ok(csv.includes('"-12"'));
});

test("genre context is declared, strict, and presets remain advisory",()=>{
  assert.deepEqual(coachContext({genre:"tech-house",slot:"warmup",goal:"bass",privatePath:"discard"}),{genre:"tech-house",slot:"warmup",goal:"bass"});
  for(const genre of ["__proto__","constructor","rap",null]){
    assert.throws(()=>coachContext({genre}));
  }
  assert.throws(()=>coachContext({slot:"unknown"}));assert.throws(()=>coachContext({goal:"unknown"}));
  assert.equal(GENRES.techno.minBpm,130);assert.equal(GENRES["tech-house"].maxBpm,138);
});
test("genre-aware coach cites actual candidate index and never creates measured claims",()=>{
  const report=synthetic(60,t=>({gain:t<20?.75:.18,bpm:142,frequency:t<40?50:1800}));
  const techno=buildCoachPlan(report,{genre:"techno",goal:"bass",slot:"peak"});
  const house=buildCoachPlan(report,{genre:"tech-house",goal:"bass",slot:"warmup"});
  assert.equal(techno.tasks[0].kind,"bass");assert.equal(house.tasks[0].kind,"bass");
  assert.notEqual(techno.tasks[0].title,house.tasks[0].title);
  assert.notEqual(techno.tasks[0].context,house.tasks[0].context);
  assert.match(techno.tasks[0].title,/rumble/i);assert.match(house.tasks[0].title,/bajo/i);
  for(const t of techno.tasks.filter(x=>x.type==="measured")){
    const f=report.findings[t.findingIndex];assert.equal(t.startSec,f.startSec);assert.equal(t.endSec,f.endSec);assert.equal(t.evidence,f.detail);
  }
  const done=buildCoachPlan(report,{genre:"techno"},report.findings.map((_,i)=>i));
  assert.equal(done.tasks.length,1);assert.equal(done.tasks[0].type,"manual");assert.equal(done.remaining,0);
  assert.equal(buildCoachPlan({...report,findings:[]},{genre:"tech-house"}).tasks[0].type,"manual");
  assert.ok(findingAdvice({kind:"constructor"},{genre:"techno"}).title);
});
test("manual 4/4 phrase range calculates duration without inventing a downbeat",()=>{
  assert.deepEqual(phraseRange(5,128,16,80),{startSec:5,endSec:35,seconds:30,bars:16,bpm:128});
  assert.equal(phraseRange(0,144,32,80).seconds,53.333);
  for(const args of [[50,128,32,80],[0,0,16,80],[0,128,12,80],[-1,128,8,80],[0,NaN,8,80]])assert.throws(()=>phraseRange(...args));
});
test("local mentor brief excludes arbitrary imported text, paths, filenames, and notes",()=>{
  const report=synthetic(40,t=>({gain:t<20?.8:.2,bpm:142,frequency:65}));
  report.sourceMode="recording";report.filename="private-name.wav";report.marks=[{second:1,note:"SECRET_NOTE"}];
  report.findings[0].detail="SECRET_DETAIL";report.findings[0].exercise="SECRET_EXERCISE";
  const brief=coachBrief(report,{genre:"techno",slot:"peak",goal:"flow"});
  assert.match(brief,/REVIEW CANDIDATE energy/);assert.match(brief,/Window 0/);
  assert.match(brief,/MANUAL PRACTICE/);assert.ok(!/SECRET_|private-name/.test(brief));
});
test("techno and tech house synthetic tempo benchmark across declared presets",()=>{
  for(const [genre,tempos] of [["techno",[134,142,150]],["tech-house",[122,126,132]]]){
    for(const bpm of tempos){
      const a=new Analyzer(GENRES[genre]),samples=new Float32Array(RATE*20);
      for(let i=0;i<samples.length;i++){const t=i/RATE;samples[i]=.6*Math.exp(-16*((t*bpm/60)%1))*Math.sin(2*Math.PI*62*t);}
      a.push(samples);const r=a.finish();
      assert.ok(Math.abs(r.summary.bpm-bpm)<=1.5&&r.summary.bpm!==null,genre+" "+bpm+" "+JSON.stringify(r.summary));
    }
  }
});

test("track map accepts only declared times and bounded metadata, sorts without guessing",()=>{
  assert.equal(mapTime("01:02.5"),62.5);assert.equal(mapTime("1:01:02"),3662);
  assert.throws(()=>mapTime("1:62"));assert.throws(()=>mapTime("1e3"));
  const rows=[{second:"00:40",title:"Synthetic B",bpm:"142",key:"9a",privatePath:"discard"},{second:0,title:"Synthetic A"}];
  const m=mapEntries(rows,80);
  assert.deepEqual(m,[{second:0,artist:"",title:"Synthetic A",bpm:null,key:null},{second:40,artist:"",title:"Synthetic B",bpm:142,key:"9A"}]);
  for(const entry of [{second:80,title:"A"},{second:-1,title:"A"},{second:1,title:""},{second:1,title:"A",key:"13A"},{second:1,title:"A",bpm:true},{second:1,title:"A\nB"}])assert.throws(()=>mapEntries([entry],80));
  assert.throws(()=>mapEntries([rows[1],rows[1]],80));
});
test("TSV track map is strict, JSON roundtrip is separate and duration is not identity",()=>{
  const text="\uFEFFtime\tartist\ttitle\tbpm\tkey\r\n00:00\tSynthetic A\tAlpha\t142\t8A\r\n00:40\tSynthetic B\tBeta\t144\t9A\r\n";
  const m=parseMapTSV(text,80);assert.equal(m.length,2);
  const x=exportMap(m,80);assert.equal(x.provenance,"user-declared");assert.deepEqual(importMap({...x,privatePath:"discard"},80),m);
  assert.throws(()=>importMap(x,81));assert.throws(()=>importMap({...x,provenance:"detected"},80));
  assert.throws(()=>parseMapTSV("artist,title\nA,B",80));assert.throws(()=>parseMapTSV("time\tartist\ttitle\tbpm\tkey\n0\tA\tB",80));
  assert.throws(()=>parseMapTSV("time\tartist\ttitle\tbpm\tkey\n0\tA\tB\t142\t8A\n0\tA\tC\t142\t8A",80));
});
test("transition context uses complete nearby windows and separates metadata from master measurements",()=>{
  const r={durationSec:80,timeline:[
    {startSec:0,endSec:20,rmsDbfs:-16,lowBandRatio:.5,bpm:142},
    {startSec:20,endSec:40,rmsDbfs:-15,lowBandRatio:.6,bpm:142},
    {startSec:40,endSec:60,rmsDbfs:-20,lowBandRatio:.4,bpm:143},
    {startSec:60,endSec:80,rmsDbfs:-19,lowBandRatio:.4,bpm:143}
  ],findings:[{startSec:20,endSec:60},{startSec:0,endSec:20}]};
  const m=mapEntries([{second:0,title:"A",bpm:140,key:"12A"},{second:40,title:"B",bpm:144,key:"1A"}],80);
  const t=mapTransition(r,m,1,{genre:"techno",slot:"peak"});
  assert.equal(t.before.startSec,20);assert.equal(t.after.startSec,40);
  assert.deepEqual(t.delta,{rmsDb:-5,bassPp:-20,bpm:1});
  assert.equal(t.trackBpmDelta,4);assert.match(t.keyAdvice,/Vecinas/);
  assert.deepEqual(t.related,[0]);assert.deepEqual([t.startSec,t.endSec],[20,60]);
  assert.match(t.technique,/rumble/);
  assert.match(mapTransition(r,m,1,{genre:"tech-house"}).technique,/pocket/);
  assert.equal(mapRelation("8A","8B").includes("Relativa"),true);assert.match(mapRelation(null,"8A"),/Sin tonalidad/);
  assert.deepEqual(mapCandidates(m,20,60),[m[1]]);
  const close=mapEntries([{second:30,title:"A"},{second:35,title:"B"},{second:41,title:"C"}],80);
  const sparse=mapTransition(r,close,1);assert.equal(sparse.delta,null);assert.equal(sparse.before,null);assert.equal(sparse.after,null);assert.equal(sparse.trackBpmDelta,null);
  assert.throws(()=>mapTransition(r,m,0));
});

test("minute coach covers complete and partial minutes, preserving original window bounds",()=>{
  const timeline=Array.from({length:7},(_,i)=>({startSec:i*20,endSec:Math.min(125,i*20+20),rmsDbfs:i<2?-15:-21,lowBandRatio:i<2?.6:.3,bpm:i<6?142:null,regularity:i<6?.8:null,samplePeakDbfs:-4,nearFullScalePct:0}));
  const r={durationSec:125,timeline,findings:[
    {startSec:20,endSec:60,kind:"energy",detail:"PRIVATE IMPORT TEXT"},
    {startSec:40,endSec:80,kind:"bass",detail:"PRIVATE IMPORT TEXT"},
    {startSec:60,endSec:100,kind:"tempo"},
    {startSec:0,endSec:125,kind:"level"}, // impossible for native method; ignore
    {startSec:120,endSec:125,kind:"unknown"}
  ]};
  const m=minuteReviews(r,{genre:"techno",goal:"bass"},[0]);
  assert.deepEqual(m.map(x=>[x.startSec,x.endSec]),[[0,60],[60,120],[120,125]]);
  assert.deepEqual(m.map(x=>x.windows.length),[3,3,1]);
  assert.deepEqual(m.map(x=>x.findings),[[0,1],[1,2],[]]);
  assert.deepEqual(m.map(x=>x.partial),[false,false,true]);
  assert.deepEqual(m[0].metrics.rms,[-21,-15]);assert.deepEqual(m[0].metrics.bass,[30,60]);
  assert.equal(m[0].pending,1);assert.equal(m[2].tempoWindows,0);assert.equal(m[2].activeWindows,0);
  assert.equal(m[0].advice[0].kind,"bass");
  const e=m[0].advice.find(x=>x.kind==="energy"&&x.type==="measured");
  assert.equal(e.reviewedCount,1);assert.match(e.observation,/-6 dB/);
  const a=m[1].advice.find(x=>x.kind==="bass"&&x.type==="measured");
  assert.equal(a.startSec,40);assert.equal(a.endSec,80);assert.ok(a.evidence[0].startsWith("0:40–1:00"));
  assert.equal(m[2].advice.filter(x=>x.type==="manual").length,2);
  assert.equal(m[2].advice.filter(x=>x.type==="coverage").length,1);
});
test("minute advice adapts to genre, goal and slot, and keeps artistic prompts clearly manual",()=>{
  const r={durationSec:120,timeline:Array.from({length:6},(_,i)=>({startSec:i*20,endSec:(i+1)*20,rmsDbfs:-15,lowBandRatio:.5,bpm:142,regularity:.8,samplePeakDbfs:-4,nearFullScalePct:0})),findings:[]};
  const techno=minuteReviews(r,{genre:"techno",goal:"bass",slot:"peak"});
  const house=minuteReviews(r,{genre:"tech-house",goal:"bass",slot:"warmup"});
  assert.equal(techno[0].advice[0].title,"Kick y rumble");assert.equal(house[0].advice[0].title,"Relevo de bassline");
  assert.notEqual(techno[0].advice[0].context,house[0].advice[0].context);
  assert.notEqual(techno[0].advice[0].title,techno[1].advice[0].title);
  assert.ok(techno.flatMap(m=>m.advice).every(a=>a.type==="manual"&&a.evidence.length===0));
  const clipped={...r,timeline:r.timeline.map((w,i)=>({...w,nearFullScalePct:i===1?.4:0})),findings:[{startSec:20,endSec:40,kind:"level"}]};
  const a=minuteReviews(clipped,{genre:"tech-house",goal:"flow"})[0].advice[0];
  assert.equal(a.kind,"level");assert.match(a.observation,/0.4%/);assert.match(a.observation,/true peak/);
});
test("minute report uses only fixed coaching and numeric evidence, never imported free text or map",()=>{
  const r=synthetic(80,t=>({gain:t<40?.5:.23,bpm:145,frequency:62}));
  r.sourceMode="synthetic";r.filename="PRIVATE_NAME";r.marks=[{second:1,note:"SECRET_NOTE"}];r.entries=[{title:"SECRET_TRACK"}];
  r.findings[0].detail="SECRET_DETAIL";r.findings[0].exercise="SECRET_EXERCISE";
  const out=minuteReport(r,{genre:"techno"},[],[0]);
  assert.match(out,/minute-coach-v1/);assert.match(out,/MINUTO 1 \| 0:00–1:00 \| Revisado/);
  assert.match(out,/MINUTO 2 \| 1:00–1:20 \(parcial\) \| Pendiente/);
  assert.match(out,/AVISO DEL INFORME/);assert.match(out,/PRÁCTICA MANUAL/);assert.ok(!/SECRET_|PRIVATE_NAME/.test(out));
  assert.equal(minuteTime(3602.5),"1:00:02.5");
});
test("minute coach scales to maximum 24-hour report with boundary abstention",()=>{
  const timeline=Array.from({length:4320},(_,i)=>({startSec:i*20,endSec:(i+1)*20,rmsDbfs:-18,lowBandRatio:.4,bpm:128,regularity:.8,samplePeakDbfs:-5,nearFullScalePct:0}));
  const r={durationSec:86400,timeline,findings:[{kind:"energy",startSec:20,endSec:60}]};
  const m=minuteReviews(r,{genre:"tech-house",goal:"flow"});
  assert.equal(m.length,1440);assert.equal(m.at(-1).endSec,86400);assert.equal(m.at(-1).windows.length,3);
  assert.deepEqual(m[0].findings,[0]);assert.deepEqual(m[1].findings,[]);
  assert.equal(m.flatMap(x=>x.windows).length,4320);
});

test("retake compares manually aligned full minutes with power-correct RMS and no quality grade",()=>{
  const base={durationSec:120,analysisRevision:ANALYSIS_REVISION,analysisMode:"browser",sourceMode:"recording",settings:{minBpm:130,maxBpm:160},coachContext:{genre:"techno",slot:"practice",goal:"bass"},timeline:Array.from({length:6},(_,i)=>({startSec:i*20,endSec:(i+1)*20,rmsDbfs:[-10,-20,-30][i%3],lowBandRatio:.5,bpm:142,regularity:.8,samplePeakDbfs:-4,nearFullScalePct:0}))};
  const take={...base,timeline:base.timeline.map(w=>({...w,rmsDbfs:w.rmsDbfs-6,lowBandRatio:.4,bpm:144,regularity:.9}))};
  const r=retakeCompare(take,base,1,0);assert.equal(r.comparable,true);assert.equal(r.currentStart,60);assert.equal(r.baselineStart,0);
  assert.equal(r.rows[0].before,Number((10*Math.log10((.1+.01+.001)/3)).toFixed(3)));
  assert.equal(r.rows[0].delta,-6);assert.equal(r.rows[1].delta,-10);assert.equal(r.rows[2].delta,2);assert.equal(r.rows[3].delta,.1);
  assert.match(r.advice,/kick y línea de bajo/);assert.match(retakeText(r),/Δ -6/);
  assert.ok(!retakeText(r).includes("PRIVATE"));
});
test("retake withholds differences for incompatible or partial reports and missing estimates",()=>{
  const base={durationSec:80,analysisRevision:ANALYSIS_REVISION,analysisMode:"browser",sourceMode:"recording",settings:{minBpm:130,maxBpm:160},coachContext:{genre:"techno",slot:"practice"},timeline:Array.from({length:4},(_,i)=>({startSec:i*20,endSec:(i+1)*20,rmsDbfs:-15,lowBandRatio:.5,bpm:142,regularity:.8,samplePeakDbfs:-4,nearFullScalePct:0}))};
  for(const current of [{...base,analysisMode:"ffmpeg"},{...base,analysisRevision:undefined},{...base,sourceMode:"synthetic"},{...base,settings:{minBpm:120,maxBpm:150}},{...base,coachContext:{genre:"tech-house",slot:"practice"}},{...base,coachContext:{genre:"techno",slot:"peak"}}]){
    const r=retakeCompare(current,base,0,0);assert.equal(r.comparable,false);assert.ok(r.warnings.length);assert.ok(r.rows.every(x=>x.delta===null));
  }
  assert.equal(retakeCompare(base,base,1,0).comparable,false);
  const sparse={...base,timeline:base.timeline.map((w,i)=>({...w,bpm:i===0?null:w.bpm}))};
  assert.equal(retakeCompare(sparse,base,0,0).rows[2].delta,null);
  assert.throws(()=>retakeCompare(base,base,2,0));
});

test("fine changes find a gain step at a 2-second boundary without calling it a transition",()=>{
  const r=synthetic(40,t=>({gain:t<20?.6:.15,bpm:142,frequency:65}));
  assert.equal(r.structure.revision,STRUCTURE_REVISION);
  const x=r.structure.changes.find(x=>Math.abs(x.second-20)<=2);
  assert.ok(x,JSON.stringify(r.structure));
  assert.equal(x.endSec-x.startSec,8);
  assert.ok(x.rmsAfter-x.rmsBefore<-9);
  assert.deepEqual(validateStructure(r.structure,r.durationSec),r.structure);
  assert.match(minuteReport(r,{genre:"techno"}),/CAMBIO FINO CANDIDATO/);
  assert.throws(()=>validateStructure({...r.structure,changes:[{...x,second:21}]},40));
});
test("steady or silent signal abstains from fine changes; pulse phase is not a downbeat",()=>{
  const r=synthetic(40,()=>({gain:.65,bpm:150,frequency:65}));
  assert.equal(r.structure.changes.length,0);
  assert.ok(r.structure.phases.length>=1);
  assert.ok(r.structure.phases.every(x=>x.offsetSec>=0&&x.offsetSec<60/x.bpm+.0001));
  assert.ok(r.structure.phases.every(x=>x.concentration>=.58));
  const steady=new Analyzer({minBpm:130,maxBpm:160}),l=new Float32Array(RATE*40);
  for(let i=0;i<l.length;i++)l[i]=.3*Math.sin(2*Math.PI*62*i/RATE);
  steady.push(l);const st=steady.finish();
  assert.equal(st.structure.phases.length,0);assert.equal(st.structure.changes.length,0);
  const a=new Analyzer();a.push(new Float32Array(RATE*20));assert.deepEqual(a.finish().structure,{revision:STRUCTURE_REVISION,changes:[],phases:[]});
  assert.equal(pulsePhase(Array(1500).fill(1),142,.9,0,14.999),null);
});
test("PCM WAV fallback accepts exact 16 kHz 16-bit RIFF, rejects other formats",()=>{
  const size=RATE*10*2,b=Buffer.alloc(44+size);
  b.write("RIFF",0);b.writeUInt32LE(b.length-8,4);b.write("WAVEfmt ",8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(RATE,24);b.writeUInt32LE(RATE*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write("data",36);b.writeUInt32LE(size,40);b.writeInt16LE(-16384,44);b.writeInt16LE(16384,46);
  const ab=()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),d=decodePcm16kWav(ab());
  assert.equal(d.duration,10);assert.equal(d.getChannelData(0)[0],-.5);assert.equal(d.getChannelData(0)[1],.5);
  b.writeUInt32LE(44100,24);assert.equal(decodePcm16kWav(ab()),null);
  b.writeUInt32LE(RATE,24);b.writeUInt32LE(size+2,40);assert.equal(decodePcm16kWav(ab()),null);
});
