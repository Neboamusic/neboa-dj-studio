"use strict";
// Real Firefox via its built-in WebDriver BiDi endpoint. No geckodriver,
// extensions, installed packages, browser account or persistent user profile.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {spawn,spawnSync}=require("node:child_process");
const root=path.resolve(__dirname,".."),profile=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"neboa-firefox-"));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const wav=path.join(profile,"generated.wav");
const ff=spawnSync("ffmpeg",["-nostdin","-v","error","-f","lavfi","-i","sine=frequency=440:duration=21","-c:a","pcm_s16le",wav]);
assert.equal(ff.status,0,String(ff.stderr));
const types={".html":"text/html",".css":"text/css",".js":"application/javascript",".webmanifest":"application/manifest+json",".jpg":"image/jpeg"};
const allowed=new Set(["session-coach.html","core.js","session-coach-ui.js","session-coach-core.js","session-coach-worker.js","session-coach.css","site.webmanifest","assets/neboa-avatar.jpg"]);
const server=http.createServer((req,res)=>{
  const name=new URL(req.url,"http://127.0.0.1").pathname.slice(1)||"session-coach.html";
  if(!allowed.has(name)){res.writeHead(404);res.end();return;}
  res.setHeader("Content-Type",types[path.extname(name)]||"application/octet-stream");res.end(fs.readFileSync(path.join(root,name)));
});
(async()=>{
  let firefox,ws;
  try{
    await new Promise(r=>server.listen(0,"127.0.0.1",r));
    const base=process.env.NEBOA_TEST_PUBLIC==="1"?"https://neboamusic.github.io/neboa-dj-studio":"http://127.0.0.1:"+server.address().port;
    const bin=process.env.FIREFOX_BIN||(process.platform==="darwin"?"/Applications/Firefox.app/Contents/MacOS/firefox":"firefox");
    firefox=spawn(bin,["--headless","--no-remote","--profile",profile,"--remote-debugging-port=0","about:blank"],{env:{...process.env,MOZ_HEADLESS:"1",MOZ_CRASHREPORTER_DISABLE:"1"},stdio:["ignore","pipe","pipe"],detached:process.platform!=="win32"});
    const endpoint=await new Promise((resolve,reject)=>{
      let output="",done=false;
      const timer=setTimeout(()=>finish(Error("Firefox BiDi start timeout: "+output.slice(-800))),12000);
      function finish(error,url){if(done)return;done=true;clearTimeout(timer);if(error)reject(error);else resolve(url);}
      function log(chunk){output+=chunk.toString();const m=output.match(/WebDriver BiDi listening on (ws:\/\/[^\s]+)/);if(m)finish(null,m[1]);}
      firefox.stderr.on("data",log);firefox.stdout.on("data",log);firefox.once("error",finish);firefox.once("exit",code=>finish(Error("Firefox exited: "+code)));
    });
    ws=new WebSocket(endpoint+"/session");
    await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error("BiDi socket timeout")),5000);ws.addEventListener("open",()=>{clearTimeout(t);resolve();},{once:true});ws.addEventListener("error",()=>{clearTimeout(t);reject(Error("BiDi socket failed"));},{once:true});});
    let id=0;const pending=new Map(),requests=[],errors=[];
    ws.addEventListener("message",e=>{
      const m=JSON.parse(e.data);
      if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);clearTimeout(p.timer);m.type==="error"?p.reject(Error(m.error+": "+m.message)):p.resolve(m.result);}}
      else if(m.method==="log.entryAdded"&&m.params.type==="javascript"&&m.params.level==="error")errors.push(m.params.text);
      else if(m.method==="network.beforeRequestSent")requests.push(m.params.request.url);
    });
    const call=(method,params={})=>new Promise((resolve,reject)=>{
      const n=++id,timer=setTimeout(()=>{pending.delete(n);reject(Error("BiDi command timeout: "+method));},12000);
      pending.set(n,{resolve,reject,timer});ws.send(JSON.stringify({id:n,method,params}));
    });
    const session=await call("session.new",{capabilities:{alwaysMatch:{}}});
    const tree=await call("browsingContext.getTree"),context=tree.contexts[0].context;
    await call("session.subscribe",{events:["log.entryAdded","network.beforeRequestSent"],contexts:[context]});
    await call("browsingContext.navigate",{context,url:base+"/session-coach.html?firefox=beta3",wait:"complete"});
    const run=async expression=>{const r=await call("script.evaluate",{expression,target:{context},awaitPromise:true,userActivation:true,resultOwnership:"none"});if(r.type!=="success")throw Error(JSON.stringify(r.exceptionDetails));return r.result;};
    const evaluate=async expression=>JSON.parse((await run("(async()=>JSON.stringify(await ("+expression+")))()")).value);
    const action=expression=>run("(async()=>{"+expression+";return true})()");
    const until=async expression=>{for(let i=0;i<100;i++){if(await evaluate(expression))return;await wait(100);}throw Error("Timeout: "+expression+" / "+await evaluate("document.getElementById('sessionStatus').textContent"));};
    await until("document.readyState==='complete' && typeof SessionCoach==='object'");
    await action("document.getElementById('demoSession').click()");
    await until("!document.getElementById('coachResults').hidden && !document.getElementById('playPause').disabled");
    const demo=await evaluate("({metrics:document.querySelectorAll('.coach-metric').length,rows:document.querySelectorAll('#windowRows tr').length,findings:document.querySelectorAll('.coach-finding').length})");
    assert.deepEqual(demo,{metrics:9,rows:4,findings:1});
    assert.equal(await evaluate("document.getElementById('mentorGenre').value"),"techno");
    await action("document.getElementById('mentorGenre').value='tech-house';document.getElementById('mentorGenre').dispatchEvent(new Event('change'));document.getElementById('mentorSlot').value='warmup';document.getElementById('mentorSlot').dispatchEvent(new Event('change'))");
    assert.ok(await evaluate("document.getElementById('mentorTasks').textContent.includes('Conservar el groove')"));
    await action("document.getElementById('phraseStart').value=5;document.getElementById('phraseBpm').value=128;document.getElementById('phraseBars').value=16;document.getElementById('phraseApply').click()");
    assert.ok(await evaluate("document.getElementById('phraseStatus').textContent.includes('30.00 s')"));
    const layout=[];
    for(const width of [1440,1024,768,390,320]){
      await call("browsingContext.setViewport",{context,viewport:{width,height:900},devicePixelRatio:1});
      await wait(100);
      const m=await evaluate("({width:innerWidth,scroll:document.documentElement.scrollWidth})");assert.ok(m.scroll<=width+1,JSON.stringify(m));layout.push(m);
    }
    await action("document.getElementById('chartTempo').click()");
    assert.equal(await evaluate("document.getElementById('chartTempo').getAttribute('aria-pressed')"),"true");
    await action("document.getElementById('clearLoop').click();document.getElementById('seekPosition').value=5;document.getElementById('seekPosition').dispatchEvent(new Event('input'));document.getElementById('setLoopIn').click();document.getElementById('seekPosition').value=10;document.getElementById('seekPosition').dispatchEvent(new Event('input'));document.getElementById('setLoopOut').click()");
    assert.ok(await evaluate("document.getElementById('rangeLabel').textContent.includes('5.0 s')"));
    await action("document.getElementById('loopRegion').click();document.getElementById('playPause').click()");
    await until("!document.getElementById('sessionAudio').paused");
    await action("document.getElementById('sessionAudio').currentTime=10.1;document.getElementById('sessionAudio').dispatchEvent(new Event('timeupdate'))");
    await until("document.getElementById('sessionAudio').currentTime>=5 && document.getElementById('sessionAudio').currentTime<7");
    await action("document.getElementById('playPause').click();document.getElementById('clearLoop').click();document.querySelector('.coach-finding').click();document.getElementById('reviewFinding').click()");
    assert.equal(await evaluate("document.getElementById('reviewProgressText').textContent"),"1 / 1 revisados");
    const exported=await evaluate("(async()=>{let saved;const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{saved=b;return 'blob:test'};HTMLAnchorElement.prototype.click=()=>{};document.getElementById('exportPracticeCSV').click();URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click;return await saved.text()})()");
    assert.ok(exported.includes("reviewed")&&exported.includes("yes"));
    // Upload a synthetic local WAV through the file input, not a network request.
    const node=await run("document.getElementById('sessionFile')");
    assert.ok(node.sharedId,"file input must be a BiDi shared node");
    await call("input.setFiles",{context,element:{sharedId:node.sharedId},files:[wav]});
    await until("Number.isFinite(document.getElementById('sessionAudio').duration) && Math.abs(document.getElementById('sessionAudio').duration-21)<.01");
    await action("document.getElementById('analyzeSession').click()");
    let nativeDecode="blocked-or-slow";
    for(let i=0;i<35;i++){
      if(await evaluate("document.getElementById('sessionStatus').textContent.includes('Análisis finalizado')")){nativeDecode="passed";break;}
      await wait(100);
    }
    if(nativeDecode!=="passed"){
      // Do not claim native browser decoding passed. Confirm the cancellation
      // actually unlocks the UI, then exercise the documented local CLI route.
      await action("document.getElementById('cancelAnalysis').click()");
      await until("document.getElementById('sessionStatus').textContent.includes('Análisis cancelado') && !document.getElementById('analyzeSession').disabled");
      const cli=spawnSync(process.execPath,[path.join(root,"session-coach-cli.js"),wav,"130","160"],{encoding:"utf8"});
      assert.equal(cli.status,0,cli.stderr);
      const reportFile=path.join(profile,"generated-report.json");fs.writeFileSync(reportFile,cli.stdout);
      const input=await run("document.getElementById('reportFile')");
      await call("input.setFiles",{context,element:{sharedId:input.sharedId},files:[reportFile]});
      await until("document.getElementById('sessionStatus').textContent.includes('Informe importado con audio') && !document.getElementById('playPause').disabled");
      assert.ok(await evaluate("document.getElementById('waveLabel').textContent.includes('PICOS AGREGADOS')"));
      await action("document.getElementById('seekPosition').value=5;document.getElementById('seekPosition').dispatchEvent(new Event('input'))");
      await until("Math.abs(document.getElementById('sessionAudio').currentTime-5)<.2");
    }
    // Explicit alternative PCM path, no Web Audio decoder required. It
    // remains distinct from native decode and CLI mode in report metadata.
    const pcm=path.join(profile,"generated-pcm16k.wav");
    const made=spawnSync("ffmpeg",["-nostdin","-v","error","-f","lavfi","-i","sine=frequency=110:sample_rate=16000:duration=21","-c:a","pcm_s16le",pcm]);
    assert.equal(made.status,0,String(made.stderr));
    const input=await run("document.getElementById('sessionFile')");
    await call("input.setFiles",{context,element:{sharedId:input.sharedId},files:[pcm]});
    await until("Number.isFinite(document.getElementById('sessionAudio').duration)&&Math.abs(document.getElementById('sessionAudio').duration-21)<.01");
    await action("document.getElementById('pcmWavMode').checked=true;document.getElementById('analyzeSession').click()");
    await until("document.getElementById('sessionStatus').textContent.includes('Análisis finalizado')");
    const pcmReport=await evaluate("(async()=>{let saved;const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{saved=b;return 'blob:test'};HTMLAnchorElement.prototype.click=()=>{};document.getElementById('exportReport').click();URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click;return JSON.parse(await saved.text())})()");
    assert.equal(pcmReport.analysisMode,"pcm16k-wav");assert.equal(pcmReport.structure.revision,"structure-candidates-v1");
    const audio=await evaluate("({duration:document.getElementById('sessionAudio').duration,rows:document.querySelectorAll('#windowRows tr').length,metrics:document.querySelectorAll('.coach-metric').length})");
    assert.equal(audio.rows,2);assert.equal(audio.metrics,9);
    const remote=requests.filter(u=>/^https?:/.test(u)&&new URL(u).origin!==new URL(base).origin);
    assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);
    console.log(JSON.stringify({browser:"Firefox "+(session.capabilities?.browserVersion||""),demo,layout,manualAB:true,playback:true,reviewProgress:true,csv:true,chartModes:true,genreMentor:true,phraseLab:true,actualSyntheticWav:audio,nativeDecode,cliFallback:nativeDecode!=="passed",pcmWavFallback:true,externalRequests:remote.length,jsExceptions:errors.length}));
    await call("session.end").catch(()=>{});
  }finally{
    if(ws)ws.close();
    if(firefox&&!firefox.killed){try{if(process.platform==="win32")firefox.kill();else process.kill(-firefox.pid,"SIGTERM");}catch(e){}}
    await new Promise(r=>server.close(r));await wait(500);fs.rmSync(profile,{recursive:true,force:true});
  }
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
