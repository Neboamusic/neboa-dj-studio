#!/usr/bin/env node
"use strict";
// FFmpeg streams decoded PCM; no temporary audio files, no uploads.
const {spawn}=require("node:child_process");
const {Analyzer,RATE,GENRES,COACH_REVISION,coachContext,minuteReport,LOUDNESS_REVISION,validateLoudness}=require("./session-coach-core.js");
async function analyze(file,settings={},context={}){
  context=coachContext(context);
  const analyzer=new Analyzer(settings);
  const stat=await require("node:fs/promises").stat(file);
  if(!stat.isFile())throw Error("Choose a regular local audio file.");
  const proc=spawn("ffmpeg",["-nostdin","-hide_banner","-v","error","-xerror","-protocol_whitelist","file,pipe","-format_whitelist","wav,mp3,flac,aiff,mov,ogg,matroska,webm,aac,asf","-i",file,"-map","0:a:0","-vn","-ac","2","-ar",String(RATE),"-f","f32le","pipe:1"],{stdio:["ignore","pipe","pipe"]});
  let error="",carry=Buffer.alloc(0);
  proc.stderr.on("data",b=>{if(error.length<4000)error+=b.toString().slice(0,4000-error.length);});
  const done=new Promise((resolve,reject)=>{proc.once("error",reject);proc.once("close",code=>resolve(code));});
  // Attach rejection handler immediately, even while consuming stdout.
  done.catch(()=>{});
  try{
    for await(const buf of proc.stdout){
      const data=carry.length?Buffer.concat([carry,buf]):buf;
      const frames=Math.floor(data.length/8),left=new Float32Array(frames),right=new Float32Array(frames);
      for(let i=0;i<frames;i++){left[i]=data.readFloatLE(i*8);right[i]=data.readFloatLE(i*8+4);}
      if(frames)analyzer.push(left,right);
      carry=data.subarray(frames*8);
    }
    const code=await done;
    if(code!==0||carry.length)throw Error("FFmpeg failed ("+code+"). "+error);
    return {...analyzer.finish(),sourceMode:"recording",analysisMode:"ffmpeg",coachContext:context,coachRevision:COACH_REVISION};
  }catch(e){proc.kill();await done.catch(()=>{});throw e;}
}

function parseLoudness(text){
  const summary=text.slice(text.lastIndexOf("Summary:"));
  const value=(regex,label)=>{
    const m=summary.match(regex);
    if(!m)throw Error("FFmpeg EBU R128 did not return finite "+label+".");
    return Number(m[1]);
  };
  return validateLoudness({revision:LOUDNESS_REVISION,integratedLufs:value(/\bI:\s*(-?\d+(?:\.\d+)?)\s+LUFS/,"integrated loudness"),rangeLu:value(/\bLRA:\s*(\d+(?:\.\d+)?)\s+LU/,"loudness range"),truePeakDbtp:value(/\bPeak:\s*(-?\d+(?:\.\d+)?)\s+dBFS/,"true peak")});
}
async function measureLoudness(file){
  const stat=await require("node:fs/promises").stat(file);
  if(!stat.isFile())throw Error("Choose a regular local audio file.");
  const p=spawn("ffmpeg",["-nostdin","-hide_banner","-v","info","-xerror","-protocol_whitelist","file,pipe","-format_whitelist","wav,mp3,flac,aiff,mov,ogg,matroska,webm,aac,asf","-i",file,"-map","0:a:0","-vn","-af","ebur128=peak=true","-f","null","-"],{stdio:["ignore","ignore","pipe"]});
  let tail="";p.stderr.on("data",b=>{tail=(tail+b.toString()).slice(-65536);});
  const code=await new Promise((resolve,reject)=>{p.once("error",reject);p.once("close",resolve);});
  if(code!==0)throw Error("FFmpeg original loudness measurement failed ("+code+").");
  return parseLoudness(tail);
}
async function main(){
  const args=process.argv.slice(2),file=args.shift();
  if(!file||file==="--help"){console.log("Usage: node session-coach-cli.js /path/to/recording [minBpm maxBpm] [--profile techno|tech-house|neutral] [--slot practice|warmup|peak|closing] [--goal flow|bass|rhythm|phrasing|levels] [--minute-report] [--loudness] > report.json\nRequires Node.js and FFmpeg; audio is read only. Genre is DJ-declared, presets are editable. --minute-report emits a plain-text coaching report instead of JSON; redirect to a .txt file. --loudness adds original-resolution EBU R128 integrated loudness, LRA and true peak (a second read-only pass).");return;}
  let minuteText=false,loudness=false;
  const values=[],ctx={},fields={"--profile":"genre","--slot":"slot","--goal":"goal"};
  while(args.length){
    const arg=args.shift();
    if(arg==="--loudness"){if(loudness)throw Error("Repeated option: "+arg);loudness=true;}
    else if(arg==="--minute-report"){if(minuteText)throw Error("Repeated option: "+arg);minuteText=true;}
    else if(Object.hasOwn(fields,arg)){
      const key=fields[arg];if(Object.hasOwn(ctx,key)||!args.length)throw Error("Missing or repeated option: "+arg);
      ctx[key]=args.shift();
    }else if(/^--/.test(arg))throw Error("Unknown option: "+arg);
    else values.push(arg);
  }
  if(values.length!==0&&values.length!==2)throw Error("Provide both minBpm and maxBpm, or neither.");
  const context=coachContext(ctx),preset=GENRES[context.genre];
  const report=await analyze(require("node:path").resolve(file),{minBpm:values[0]??preset.minBpm,maxBpm:values[1]??preset.maxBpm},context);
  if(loudness)report.originalLoudness=await measureLoudness(require("node:path").resolve(file));
  process.stdout.write(minuteText?minuteReport(report,context):JSON.stringify(report,null,2)+"\n");
}
if(require.main===module)main().catch(e=>{console.error("Session Coach:",e.message);process.exitCode=1;});
module.exports={analyze,measureLoudness,parseLoudness};
