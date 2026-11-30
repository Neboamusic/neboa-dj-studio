"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const {spawnSync}=require("node:child_process");
const {Analyzer,PeakEnvelope,RATE,SCHEMA,ANALYSIS_REVISION,settings,practiceCSV}=require("../session-coach-core.js");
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
