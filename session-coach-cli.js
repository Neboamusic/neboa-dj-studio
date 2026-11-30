#!/usr/bin/env node
"use strict";
// FFmpeg streams decoded PCM; no temporary audio files, no uploads.
const {spawn}=require("node:child_process");
const {Analyzer,RATE}=require("./session-coach-core.js");
async function analyze(file,settings={}){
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
    return {...analyzer.finish(),sourceMode:"recording",analysisMode:"ffmpeg"};
  }catch(e){proc.kill();await done.catch(()=>{});throw e;}
}
async function main(){
  const [file,min,max]=process.argv.slice(2);
  if(!file||file==="--help"){console.log("Usage: node session-coach-cli.js /path/to/recording [minBpm maxBpm] > report.json\nRequires Node.js and FFmpeg; audio is read only.");return;}
  if(process.argv.length>5)throw Error("Too many arguments.");
  const report=await analyze(require("node:path").resolve(file),{minBpm:min??110,maxBpm:max??170});
  process.stdout.write(JSON.stringify(report,null,2)+"\n");
}
if(require.main===module)main().catch(e=>{console.error("Session Coach:",e.message);process.exitCode=1;});
module.exports={analyze};
