"use strict";
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),assert=require("node:assert/strict");
const {spawn,spawnSync}=require("node:child_process");
const root=path.resolve(__dirname,".."),profile=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"neboa-coach-chrome-"));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const wav=path.join(profile,"generated.wav");
const ff=spawnSync("ffmpeg",["-nostdin","-v","error","-f","lavfi","-i","sine=frequency=440:duration=21","-c:a","pcm_s16le",wav]);
assert.equal(ff.status,0,String(ff.stderr));
const types={".html":"text/html",".css":"text/css",".js":"application/javascript",".webmanifest":"application/manifest+json",".jpg":"image/jpeg"};
const server=http.createServer((req,res)=>{
  const name=new URL(req.url,"http://127.0.0.1").pathname.slice(1)||"session-coach.html";
  const allowed=new Set(["session-coach.html","core.js","session-coach-ui.js","session-coach-core.js","session-coach-worker.js","session-coach.css","styles.css","site.webmanifest","assets/neboa-avatar.jpg"]);
  if(!allowed.has(name)){res.writeHead(404);res.end();return;}
  res.setHeader("Content-Type",types[path.extname(name)]||"application/octet-stream");res.end(fs.readFileSync(path.join(root,name)));
});
(async()=>{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const port=server.address().port,base=process.env.NEBOA_TEST_PUBLIC==="1"?"https://neboamusic.github.io/neboa-dj-studio":"http://127.0.0.1:"+port;
  const chromeBin=process.env.CHROME_BIN||(process.platform==="darwin"?"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome":"google-chrome");
  const chrome=spawn(chromeBin,["--headless=new","--no-first-run","--no-default-browser-check","--disable-sync","--disable-background-networking","--disable-component-update","--disable-extensions","--remote-debugging-port=0","--user-data-dir="+profile,base+"/session-coach.html"],{stdio:"ignore"});
  let ws;
  try{
    const active=path.join(profile,"DevToolsActivePort");
    let cdpPort="",page=null;
    for(let i=0;i<100;i++){
      if(fs.existsSync(active))cdpPort=fs.readFileSync(active,"utf8").split("\n")[0];
      if(/^\d+$/.test(cdpPort))break;await wait(100);
    }
    assert.ok(/^\d+$/.test(cdpPort),"CDP not available");
    for(let i=0;i<120&&!page;i++){
      try{const pages=await (await fetch("http://127.0.0.1:"+cdpPort+"/json/list")).json();
        page=pages.find(p=>p.type==="page"&&p.url.startsWith(base));}catch(e){}
      if(!page)await wait(100);
    }
    assert.ok(page,"test page missing");
    ws=new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{ws.addEventListener("open",resolve,{once:true});ws.addEventListener("error",reject,{once:true});});
    let id=0;const pending=new Map(),errors=[],requests=[];
    ws.addEventListener("message",e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}}else if(m.method==="Runtime.exceptionThrown")errors.push(m.params.exceptionDetails.text);else if(m.method==="Network.requestWillBeSent")requests.push(m.params.request.url);});
    const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
    const evaluate=async(expression)=>{const v=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(v.exceptionDetails)throw Error(JSON.stringify(v.exceptionDetails));return v.result.value;};
    const until=async(expr)=>{for(let i=0;i<140;i++){if(await evaluate(expr))return;await wait(100);}throw Error("Timeout: "+expr+" Status: "+await evaluate("document.getElementById('sessionStatus').textContent"));};
    await call("Runtime.enable");await call("Network.enable");
    await until("document.readyState==='complete' && typeof SessionCoach==='object'");
    await call("Page.enable");
    const sizes=[1440,1024,768,390,320],layout=[];
    async function checkLayout(state){
      for(const width of sizes){
        await call("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:false});
        await wait(100);
        const info=await evaluate("({width:innerWidth,scroll:document.documentElement.scrollWidth,buttons:[...document.querySelectorAll('button:not([disabled])')].filter(e=>e.getClientRects().length).length,heading:!!document.querySelector('h1'),overlapping:[...document.querySelectorAll('.button:not([disabled]),.coach-finding')].filter(e=>e.getClientRects().length).filter(e=>{const r=e.getBoundingClientRect();return r.left<-.5||r.right>innerWidth+.5}).map(e=>e.id||e.textContent.slice(0,30))})");
        assert.ok(info.scroll<=width+1,state+" overflow "+width+" "+JSON.stringify(info));
        assert.deepEqual(info.overlapping,[],state+" control overflow at "+width);
        assert.ok(info.heading&&info.buttons>0);layout.push({state,width,scroll:info.scroll});
      }
      await call("Emulation.setDeviceMetricsOverride",{width:1440,height:960,deviceScaleFactor:1,mobile:false});
      await wait(100);
    }
    const capture=async(name)=>{
      if(!process.env.NEBOA_SCREENSHOT_DIR||(process.env.NEBOA_SCREENSHOT_ONLY==="minute"&&!name.startsWith("minute-coach-"))||(process.env.NEBOA_SCREENSHOT_ONLY==="retake"&&!name.startsWith("retake-"))||(process.env.NEBOA_SCREENSHOT_ONLY==="structure"&&!name.startsWith("structure-")))return;
      const shot=await call("Page.captureScreenshot",{format:"jpeg",quality:75,fromSurface:true});
      fs.writeFileSync(path.join(process.env.NEBOA_SCREENSHOT_DIR,name+".jpg"),Buffer.from(shot.data,"base64"));
    };
    await checkLayout("empty");await capture("empty-desktop");
    await evaluate("document.getElementById('demoSession').click()");
    await until("!document.getElementById('coachResults').hidden && document.getElementById('sessionStatus').textContent.includes('Demo sintética')");
    const demo=await evaluate("({metrics:document.querySelectorAll('.coach-metric').length,findings:document.querySelectorAll('.coach-finding').length,rows:document.querySelectorAll('#windowRows tr').length})");
    assert.equal(demo.metrics,9);assert.equal(demo.rows,4);assert.ok(demo.findings>=1);
    await until("!document.getElementById('playPause').disabled");
    await checkLayout("analyzed");await capture("analyzed-desktop");
    assert.equal(await evaluate("document.getElementById('mentorGenre').value"),"techno");
    assert.equal(await evaluate("document.getElementById('minuteCount').textContent"),"2");
    assert.ok(await evaluate("document.querySelector('.structure-review').textContent.includes('candidato(s)')"));
    assert.ok(await evaluate("document.querySelector('.structure-row').textContent.includes('RMS')"));
    if(process.env.NEBOA_SCREENSHOT_ONLY==="structure"){
      await call("Emulation.setDeviceMetricsOverride",{width:1440,height:1100,deviceScaleFactor:1,mobile:false});
      await evaluate("document.querySelector('.structure-review').scrollIntoView({block:'center',behavior:'instant'})");await wait(150);await capture("structure-desktop");
      await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});
      await evaluate("document.querySelector('.structure-review').scrollIntoView({block:'center',behavior:'instant'})");await wait(150);await capture("structure-mobile");
      await call("Emulation.setDeviceMetricsOverride",{width:1440,height:960,deviceScaleFactor:1,mobile:false});
    }

    await evaluate("document.getElementById('seekPosition').value=5;document.getElementById('seekPosition').dispatchEvent(new Event('input'));document.getElementById('phraseSuggest').click()");
    assert.ok(await evaluate("document.getElementById('phraseStatus').textContent.includes('NO es el primer tiempo')||document.getElementById('phraseStatus').textContent.includes('Sin fase candidata')"));

    assert.equal(await evaluate("document.getElementById('minuteCandidateCount').textContent"),"1");
    assert.ok(await evaluate("document.querySelector('.minute-tip.measured').textContent.includes('RMS entre primera y última ventana')"));
    assert.equal(await evaluate("document.querySelectorAll('.minute-tip.manual').length"),2);
    await evaluate("document.querySelectorAll('.minute-row')[1].click()");
    assert.ok(await evaluate("document.getElementById('minuteDetail').textContent.includes('1:00–1:20')&&document.getElementById('minuteDetail').textContent.includes('tramo parcial')"));
    assert.equal(await evaluate("document.querySelectorAll('.minute-tip.measured').length"),0);
    assert.equal(await evaluate("document.querySelectorAll('.minute-tip.manual').length"),2);
    await evaluate("document.querySelectorAll('.minute-row')[0].click();document.querySelector('.minute-listen').click()");
    await until("!document.getElementById('sessionAudio').paused");
    await evaluate("document.getElementById('sessionAudio').currentTime=60.1;document.getElementById('sessionAudio').dispatchEvent(new Event('timeupdate'))");
    await until("document.getElementById('sessionAudio').paused");
    await evaluate("document.querySelector('#minuteDetail .minute-actions button[aria-pressed]').click()");
    assert.equal(await evaluate("document.getElementById('minuteDoneCount').textContent"),"1");
    await evaluate("document.getElementById('minuteFilter').value='done';document.getElementById('minuteFilter').dispatchEvent(new Event('change'))");
    assert.equal(await evaluate("document.querySelectorAll('.minute-row').length"),1);
    await evaluate("document.getElementById('minuteFilter').value='all';document.getElementById('minuteFilter').dispatchEvent(new Event('change'));document.getElementById('seekPosition').value=65;document.getElementById('seekPosition').dispatchEvent(new Event('input'));document.getElementById('minuteAtCursor').click()");
    assert.equal(await evaluate("document.getElementById('minuteJump').value"),"2");
    assert.ok(await evaluate("Math.abs(Number(document.getElementById('seekPosition').value)-65)<.1"));
    await evaluate("document.getElementById('minuteJump').value=1;document.getElementById('minuteGo').click()");
    assert.equal(await evaluate("document.getElementById('minuteJump').value"),"1");

    assert.ok(await evaluate("document.getElementById('mentorTasks').textContent.includes('Mantener tensión')"));
    await evaluate("document.getElementById('mentorGenre').value='tech-house';document.getElementById('mentorGenre').dispatchEvent(new Event('change'));document.getElementById('mentorSlot').value='warmup';document.getElementById('mentorSlot').dispatchEvent(new Event('change'));document.getElementById('mentorGoal').value='phrasing';document.getElementById('mentorGoal').dispatchEvent(new Event('change'))");
    assert.ok(await evaluate("document.getElementById('mentorTasks').textContent.includes('Conservar el groove')&&document.getElementById('mentorTasks').textContent.includes('Entrena el cambio de frase')"));
    assert.ok(await evaluate("document.getElementById('minuteDetail').textContent.includes('Entradas y hooks')&&document.getElementById('minuteDetail').textContent.includes('Conservar el groove')"));

    assert.deepEqual(await evaluate("[Number(document.getElementById('minBpm').value),Number(document.getElementById('maxBpm').value)]"),[130,160]);
    const brief=await evaluate("(async()=>{let saved;const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{saved=b;return 'blob:test'};HTMLAnchorElement.prototype.click=()=>{};document.getElementById('exportCoachBrief').click();URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click;return await saved.text()})()");
    assert.ok(brief.includes("Tech house")&&brief.includes("REVIEW CANDIDATE")&&brief.includes("Window "));
    await evaluate("document.getElementById('phraseStart').value=5;document.getElementById('phraseBpm').value=128;document.getElementById('phraseBars').value=16;document.getElementById('phraseApply').click()");
    assert.ok(await evaluate("document.getElementById('rangeLabel').textContent.includes('30.0 s')&&document.getElementById('phraseStatus').textContent.includes('30.00 s')"));
    await evaluate("document.getElementById('phraseStart').value=79;document.getElementById('phraseApply').click()");
    assert.ok(await evaluate("document.getElementById('phraseStatus').textContent.includes('No hay espacio')"));
    await evaluate("document.getElementById('mentorGenre').value='techno';document.getElementById('mentorGenre').dispatchEvent(new Event('change'));document.getElementById('mentorSlot').value='practice';document.getElementById('mentorSlot').dispatchEvent(new Event('change'));document.getElementById('mentorGoal').value='flow';document.getElementById('mentorGoal').dispatchEvent(new Event('change'))");
    assert.ok(await evaluate("document.getElementById('sourceExpanded').hidden"));
    await evaluate("document.getElementById('sourceEdit').click()");
    assert.ok(await evaluate("!document.getElementById('sourceExpanded').hidden"));
    await evaluate("document.getElementById('sourceEdit').click()");
    await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});
    await wait(100);
    assert.equal(await evaluate("[...document.querySelectorAll('.coach-metric')].filter(e=>e.getClientRects().length).length"),3);
    await evaluate("document.getElementById('moreMetrics').click()");
    assert.equal(await evaluate("[...document.querySelectorAll('.coach-metric')].filter(e=>e.getClientRects().length).length"),9);
    await evaluate("document.getElementById('moreMetrics').click()");
    await call("Emulation.setDeviceMetricsOverride",{width:1440,height:960,deviceScaleFactor:1,mobile:false});
    await wait(100);
    await evaluate("document.querySelector('.coach-finding').click()");
    assert.ok(await evaluate("document.querySelector('.coach-finding.active')!==null && !document.getElementById('markFinding').disabled"));
    await evaluate("document.getElementById('zoomIn').click();document.getElementById('zoomIn').click()");
    assert.equal(await evaluate("document.getElementById('zoomLabel').textContent"),"4×");
    await evaluate("document.getElementById('seekPosition').value=25;document.getElementById('seekPosition').dispatchEvent(new Event('input'))");
    await until("Math.abs(document.getElementById('sessionAudio').currentTime-25)<.2");
    await evaluate("document.getElementById('loopRegion').click()");
    assert.equal(await evaluate("document.getElementById('loopRegion').getAttribute('aria-pressed')"),"true");
    await evaluate("document.getElementById('listenFinding').click()");
    await until("!document.getElementById('sessionAudio').paused");
    await evaluate("document.getElementById('sessionAudio').currentTime=60.1");
    await until("document.getElementById('sessionAudio').currentTime>=20 && document.getElementById('sessionAudio').currentTime<22");
    await evaluate("document.getElementById('playPause').click()");
    await until("document.getElementById('sessionAudio').paused");
    await evaluate("document.getElementById('loopRegion').click();document.getElementById('zoomReset').click();document.getElementById('findingFilter').value='tempo';document.getElementById('findingFilter').dispatchEvent(new Event('change'))");
    assert.equal(await evaluate("document.querySelectorAll('.coach-finding').length"),0);
    await evaluate("document.getElementById('findingFilter').value='all';document.getElementById('findingFilter').dispatchEvent(new Event('change'))");
    assert.ok(await evaluate("document.querySelectorAll('.coach-finding').length")>=1);
    await evaluate("document.activeElement.blur();document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}))");
    assert.ok(await evaluate("Number(document.getElementById('seekPosition').value)>=24"));
    await evaluate("document.getElementById('markFinding').click()");
    assert.equal(await evaluate("document.activeElement.id"),"markNote");
    await evaluate("document.activeElement.blur()");
    await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});
    await evaluate("window.scrollTo({top:0,behavior:'instant'})");await wait(150);await capture("analyzed-mobile");
    if(process.env.NEBOA_SCREENSHOT_DIR&&process.env.NEBOA_SCREENSHOT_ONLY!=="minute"){
      await evaluate("document.getElementById('timelineSection').scrollIntoView({block:'start',behavior:'instant'})");await wait(150);await capture("timeline-mobile");
    }
    await call("Emulation.setDeviceMetricsOverride",{width:1440,height:1100,deviceScaleFactor:1,mobile:false});await wait(150);
    await evaluate("window.scrollTo({top:0,behavior:'instant'})");await wait(150);await capture("analyzed-desktop");
    await evaluate("document.getElementById('chartTempo').click()");
    assert.equal(await evaluate("document.getElementById('chartTempo').getAttribute('aria-pressed')"),"true");
    assert.ok(await evaluate("document.getElementById('energyChart').getAttribute('aria-label').includes('BPM')"));
    await evaluate("document.getElementById('chartLevels').click()");
    assert.ok(await evaluate("document.getElementById('legendSecondary').textContent.includes('Pico')"));
    await evaluate("document.getElementById('chartEnergy').click()");
    await evaluate("document.getElementById('clearLoop').click();document.getElementById('seekPosition').value=5;document.getElementById('seekPosition').dispatchEvent(new Event('input'));document.getElementById('setLoopIn').click();document.getElementById('seekPosition').value=10;document.getElementById('seekPosition').dispatchEvent(new Event('input'));document.getElementById('setLoopOut').click()");
    assert.ok(await evaluate("document.getElementById('rangeLabel').textContent.includes('5.0 s')"));
    await evaluate("document.getElementById('loopRegion').click();document.getElementById('sessionAudio').currentTime=10.1;document.getElementById('sessionAudio').dispatchEvent(new Event('timeupdate'))");
    await until("Math.abs(document.getElementById('sessionAudio').currentTime-5)<.2");
    await evaluate("document.getElementById('clearLoop').click()");
    assert.ok(await evaluate("document.getElementById('loopRegion').disabled"));
    await evaluate("document.querySelector('.coach-finding').click();document.getElementById('reviewFinding').click()");
    assert.equal(await evaluate("document.getElementById('reviewProgressText').textContent"),"1 / 1 revisados");
    await evaluate("document.getElementById('reviewFilter').value='pending';document.getElementById('reviewFilter').dispatchEvent(new Event('change'))");
    assert.equal(await evaluate("document.querySelectorAll('.coach-finding').length"),0);
    await evaluate("document.getElementById('reviewFilter').value='reviewed';document.getElementById('reviewFilter').dispatchEvent(new Event('change'))");
    assert.equal(await evaluate("document.querySelectorAll('.coach-finding').length"),1);
    await evaluate("document.getElementById('reviewFilter').value='all';document.getElementById('reviewFilter').dispatchEvent(new Event('change'))");
    const csv=await evaluate("(async()=>{let saved;const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{saved=b;return 'blob:test'};HTMLAnchorElement.prototype.click=()=>{};document.getElementById('exportPracticeCSV').click();URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click;return await saved.text()})()");
    assert.ok(csv.includes('reviewed')&&csv.includes('yes')&&csv.includes('window'));
    assert.equal(await evaluate("document.querySelectorAll('.mentor-task:not(.manual)').length"),0);
    // Verify marks and JSON export contents without saving to disk.
    await evaluate("document.getElementById('markSecond').value=25;document.getElementById('markNote').value='Ensayo de frase';document.getElementById('addMark').click()");
    assert.equal(await evaluate("document.querySelectorAll('#coachMarks li').length"),1);
    const exported=await evaluate("(async()=>{let saved;const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{saved=b;return 'blob:test'};HTMLAnchorElement.prototype.click=()=>{};document.getElementById('exportReport').click();URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click;return JSON.parse(await saved.text())})()");
    assert.equal(exported.marks[0].note,"Ensayo de frase");assert.deepEqual(exported.minuteReviewed,[0]);
    assert.equal(exported.schema,"neboa-session-coach/1");
    assert.equal(exported.sourceMode,"synthetic");assert.deepEqual(exported.coachContext,{genre:"techno",slot:"practice",goal:"flow"});assert.equal(exported.waveformBinSec,.1);assert.equal(exported.analysisMode,"browser");assert.equal(exported.analysisRevision,"pulse-modulation-v2");assert.deepEqual(exported.reviewed,[0]);assert.ok(exported.waveform.length>0&&exported.waveform.length<=2400);
    const reportFile=path.join(profile,"demo-report.json");fs.writeFileSync(reportFile,JSON.stringify({...exported,privatePath:"MUST_NOT_EXPORT",originalLoudness:{revision:"ffmpeg-ebur128-v1",integratedLufs:-8.5,rangeLu:4.2,truePeakDbtp:2.1,privatePath:"MUST_NOT_EXPORT"}}));
    await call("DOM.enable");const doc=await call("DOM.getDocument");
    const setFile=async(selector,files)=>{const q=await call("DOM.querySelector",{nodeId:doc.root.nodeId,selector});await call("DOM.setFileInputFiles",{nodeId:q.nodeId,files});};
    // A fake model transport tests the end-to-end import contract, not inference.
    const adapter=require("../session-coach-local-ai.cjs"),model="synthetic-test:local";
    const plan=await adapter.runCoach(exported,model,async(method,p,body)=>p==="/api/tags"?{models:[{name:model,size:123,digest:"a".repeat(64)}]}:p==="/api/show"?{details:{format:"gguf"}}:{response:JSON.stringify({ids:body.format.properties.ids.items.enum.slice(0,body.format.properties.ids.minItems)})});
    const planFile=path.join(profile,"generated-local-plan.json");fs.writeFileSync(planFile,JSON.stringify({...plan,tasks:[{title:"UNTRUSTED PLAN TEXT"}]}));
    await setFile("#localPlanFile",[planFile]);await until("document.getElementById('localPlanStatus').textContent.includes('Prioridad importada')");
    assert.ok(await evaluate("document.getElementById('localPlanTasks').children.length===3 && !document.getElementById('localPlanTasks').textContent.includes('UNTRUSTED PLAN TEXT')"));
    const badPlan=path.join(profile,"bad-local-plan.json");fs.writeFileSync(badPlan,JSON.stringify({...plan,evidenceKey:"0".repeat(64)}));
    await setFile("#localPlanFile",[badPlan]);await until("document.getElementById('localPlanStatus').textContent.includes('no corresponde')");
    assert.equal(await evaluate("document.getElementById('localPlanTasks').children.length"),0);
    await setFile("#previousReport",[reportFile]);await until("document.querySelectorAll('#coachCompare tbody tr').length===6");
    await setFile("#reportFile",[reportFile]);await until("document.getElementById('sessionStatus').textContent.includes('Informe importado')");
    const imported=await evaluate("(async()=>{let saved;const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{saved=b;return 'blob:test'};HTMLAnchorElement.prototype.click=()=>{};document.getElementById('exportReport').click();URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click;return JSON.parse(await saved.text())})()");
    assert.equal(imported.originalLoudness.truePeakDbtp,2.1);assert.equal(imported.originalLoudness.privatePath,undefined);
    assert.ok(await evaluate("document.getElementById('originalLoudness').textContent.includes('2.1 dBTP')&&document.getElementById('originalLoudness').textContent.includes('riesgo de recorte')"));
    assert.equal(imported.privatePath,undefined);assert.deepEqual(imported.minuteReviewed,[0]);assert.equal(await evaluate("document.getElementById('minuteDoneCount').textContent"),"1");assert.equal(imported.marks.length,1);assert.deepEqual(imported.reviewed,[0]);assert.deepEqual(imported.coachContext,exported.coachContext);assert.equal(imported.analysisRevision,"pulse-modulation-v2");assert.deepEqual(imported.waveform,exported.waveform);
    await setFile("#sessionFile",[wav]);await until("Number.isFinite(document.getElementById('sessionAudio').duration)");
    await evaluate("window.__originalDecode=OfflineAudioContext.prototype.decodeAudioData;OfflineAudioContext.prototype.decodeAudioData=()=>new Promise(()=>{});document.getElementById('analyzeSession').click()");
    await until("document.getElementById('sessionStatus').textContent.includes('Decodificando')");
    await evaluate("document.getElementById('cancelAnalysis').click()");
    await until("document.getElementById('sessionStatus').textContent.includes('Análisis cancelado')&&!document.getElementById('analyzeSession').disabled");
    await evaluate("window.__originalTimer=window.setTimeout;window.setTimeout=(fn,ms,...args)=>window.__originalTimer(fn,ms===30000?200:ms,...args);document.getElementById('analyzeSession').click()");
    await until("document.getElementById('sessionStatus').textContent.includes('El decodificador del navegador no responde')&&!document.getElementById('analyzeSession').disabled");
    await evaluate("window.setTimeout=window.__originalTimer;delete window.__originalTimer;OfflineAudioContext.prototype.decodeAudioData=window.__originalDecode;delete window.__originalDecode;document.getElementById('analyzeSession').click()");
    await until("document.getElementById('sessionStatus').textContent.includes('Análisis finalizado')");
    const audio=await evaluate("({duration:document.getElementById('sessionAudio').duration,rows:document.querySelectorAll('#windowRows tr').length,metrics:document.querySelectorAll('.coach-metric').length,worker:performance.getEntriesByName(new URL('session-coach-worker.js',location.href).href).length})");
    assert.ok(Math.abs(audio.duration-21)<.01);assert.equal(audio.rows,2);assert.equal(audio.metrics,9);
    assert.ok(audio.worker>=1,"worker not fetched");
    assert.equal(await evaluate("document.getElementById('mentorGenre').value"),"techno");
    // Run a distinct synthetic Tech House demo with its search preset.
    await evaluate("document.getElementById('sourceEdit').click();document.getElementById('sourceGenre').value='tech-house';document.getElementById('sourceGenre').dispatchEvent(new Event('change'))");
    assert.deepEqual(await evaluate("[Number(document.getElementById('minBpm').value),Number(document.getElementById('maxBpm').value)]"),[118,138]);
    await evaluate("document.getElementById('demoSession').click()");
    await until("!document.getElementById('coachResults').hidden&&document.getElementById('sessionStatus').textContent.includes('Demo sintética')");
    const house=await evaluate("({genre:document.getElementById('mentorGenre').value,bpm:Number(document.querySelectorAll('.coach-metric strong')[1].textContent),coach:document.getElementById('mentorTasks').textContent})");
    assert.equal(house.genre,"tech-house");assert.ok(Math.abs(house.bpm-128)<1.5);assert.ok(house.coach.includes("groove"));
    if(process.env.NEBOA_SCREENSHOT_DIR&&process.env.NEBOA_SCREENSHOT_ONLY!=="minute"){
      await call("Emulation.setDeviceMetricsOverride",{width:1440,height:1100,deviceScaleFactor:1,mobile:false});
      await evaluate("document.getElementById('mentorSlot').value='warmup';document.getElementById('mentorSlot').dispatchEvent(new Event('change'));document.getElementById('mentorSection').scrollIntoView({block:'start',behavior:'instant'})");await wait(150);await capture("mentor-tech-house");
      await evaluate("document.getElementById('sourceEdit').click();document.getElementById('sourceGenre').value='techno';document.getElementById('sourceGenre').dispatchEvent(new Event('change'));document.getElementById('demoSession').click()");
      await until("!document.getElementById('coachResults').hidden&&document.getElementById('sessionStatus').textContent.includes('Demo sintética')");
      await evaluate("document.getElementById('mentorSlot').value='peak';document.getElementById('mentorSlot').dispatchEvent(new Event('change'));window.scrollTo({top:0,behavior:'instant'})");await wait(150);await capture("mentor-techno");
      await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});await evaluate("document.getElementById('mentorSection').scrollIntoView({block:'start',behavior:'instant'})");await wait(150);await capture("mentor-mobile");
    }
    // Current session: declare a private map; validate evidence, editing, import, isolation, and UI.
    await evaluate("document.getElementById('mapDemo').click()");
    assert.equal(await evaluate("document.querySelectorAll('.map-row').length"),2);
    assert.ok(await evaluate("document.getElementById('mapInspector').textContent.includes('Vecinas Camelot')&&document.getElementById('mapInspector').textContent.includes('ANTES')&&document.getElementById('mapInspector').textContent.includes('DESPUÉS')"));
    assert.ok(await evaluate("document.getElementById('mentorTasks').textContent.includes('Entrada declarada:')"));
    await evaluate("document.querySelectorAll('.map-select')[1].click()");
    assert.ok(await evaluate("document.getElementById('mapCursorContext').textContent.includes('Synthetic reference B')"));
    await evaluate("document.querySelector('#mapInspector .button.primary').click()");
    assert.ok(await evaluate("document.getElementById('rangeLabel').textContent.includes('40.0 s')"));
    const grab=async(id,json=true)=>evaluate("(async()=>{let saved;const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{saved=b;return 'blob:test'};HTMLAnchorElement.prototype.click=()=>{};document.getElementById("+JSON.stringify(id)+").click();URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click;const text=await saved.text();return "+(json?"JSON.parse(text)":"text")+"})()");
    const privateMap=await grab("mapExport");
    assert.equal(privateMap.schema,"neboa-session-map/1");assert.equal(privateMap.entries.length,2);
    assert.equal((await grab("exportReport")).entries,undefined);
    assert.ok(!(await grab("exportCoachBrief",false)).includes("Synthetic reference"));
    assert.ok(!(await grab("exportPracticeCSV",false)).includes("Synthetic reference"));
    await evaluate("document.querySelectorAll('.map-row')[1].querySelector('[aria-label^=Editar]').click();document.getElementById('mapTitle').value='Edited synthetic reference';document.getElementById('mapAdd').click()");
    assert.equal((await grab("mapExport")).entries[1].title,"Edited synthetic reference");
    await evaluate("document.getElementById('mapTime').value='40';document.getElementById('mapTitle').value='Duplicate';document.getElementById('mapAdd').click()");
    assert.ok(await evaluate("document.getElementById('mapStatus').textContent.includes('mismo tiempo')"));
    assert.equal(await evaluate("document.querySelectorAll('.map-row').length"),2);
    await evaluate("document.querySelectorAll('.map-row')[1].querySelector('[aria-label^=Quitar]').click()");
    assert.equal(await evaluate("document.querySelectorAll('.map-row').length"),1);
    // Import explicit TSV and JSON from synthetic fixtures; no library files.
    const mapTSV=path.join(profile,"map.tsv");fs.writeFileSync(mapTSV,"time\tartist\ttitle\tbpm\tkey\n0\tFictitious A\tEntry A\t142\t8A\n40\tFictitious B\tEntry B\t144\t9A\n");
    const mapJSON=path.join(profile,"map.json");fs.writeFileSync(mapJSON,JSON.stringify(privateMap));
    await evaluate("document.querySelector('.map-row [aria-label^=Quitar]').click()");
    await setFile("#mapFile",[mapTSV]);await until("document.querySelectorAll('.map-row').length===2");
    assert.equal((await grab("mapExport")).entries[1].title,"Entry B");
    await evaluate("document.querySelector('.map-row [aria-label^=Quitar]').click();document.querySelector('.map-row [aria-label^=Quitar]').click()");
    await setFile("#mapFile",[mapJSON]);await until("document.querySelectorAll('.map-row').length===2");
    assert.deepEqual(await grab("mapExport"),privateMap);
    await evaluate("document.querySelectorAll('.map-select')[1].click()");
    // Official-export-shaped XML and playlist TSV: prepare a row without making
    // up its position, never read Location, require an explicit add.
    const history=path.join(profile,"history.xml");
    fs.writeFileSync(history,'<?xml version="1.0"?><DJ_PLAYLISTS Version="1.0.0"><PRODUCT Name="rekordbox" Version="7"/><COLLECTION Entries="2"><TRACK TrackID="1" Name="Fictional history A" Artist="Demo Artist" AverageBpm="128" Tonality="8A" Location="file://localhost/PRIVATE_PATH"/><TRACK TrackID="2" Name="Fictional history B" Artist="Demo Artist" AverageBpm="129" Tonality="9A"/></COLLECTION><PLAYLISTS><NODE Type="0" Name="ROOT" Count="1"><NODE Type="1" Name="Fictional history" KeyType="0" Entries="2"><TRACK Key="1"/><TRACK Key="2"/></NODE></NODE></PLAYLISTS></DJ_PLAYLISTS>');
    await setFile("#historyFile",[history]);await until("!document.getElementById('historyTrack').disabled");
    await evaluate("document.getElementById('historyTrack').value='1';document.getElementById('historyTrack').dispatchEvent(new Event('change'));document.getElementById('seekPosition').value=55;document.getElementById('seekPosition').dispatchEvent(new Event('input'));document.getElementById('historyUse').click()");
    assert.equal(await evaluate("document.getElementById('mapTitle').value"),"Fictional history B");
    assert.equal(await evaluate("document.getElementById('mapTime').value"),"55");
    assert.equal(await evaluate("document.querySelectorAll('.map-row').length"),2);
    await evaluate("document.getElementById('mapAdd').click()");
    assert.equal((await grab("mapExport")).entries.length,3);
    assert.ok(!JSON.stringify(await grab("mapExport")).includes("PRIVATE_PATH"));
    await evaluate("document.querySelectorAll('.map-row')[2].querySelector('[aria-label^=Quitar]').click()");
    const playlist=path.join(profile,"playlist.tsv");fs.writeFileSync(playlist,"Track Title\tArtist\tBPM\tKey\nFictional history C\tDemo Artist\t130\t10A\n");
    await setFile("#historyFile",[playlist]);await until("document.getElementById('historyTrack').options.length===2");
    await evaluate("document.getElementById('historyTrack').value='0';document.getElementById('historyTrack').dispatchEvent(new Event('change'));document.getElementById('historyUse').click()");
    assert.equal(await evaluate("document.getElementById('mapTitle').value"),"Fictional history C");
    if(process.env.NEBOA_SCREENSHOT_ONLY==="structure"){
      await call("Emulation.setDeviceMetricsOverride",{width:1440,height:1100,deviceScaleFactor:1,mobile:false});
      await evaluate("document.querySelector('#trackMapSection .history-import').open=true;document.getElementById('trackMapSection').scrollIntoView({block:'start',behavior:'instant'})");await wait(150);await capture("structure-history");
    }

    assert.equal(await evaluate("document.querySelectorAll('.map-row').length"),2);
    await checkLayout("mapped");
    if(process.env.NEBOA_SCREENSHOT_DIR&&process.env.NEBOA_SCREENSHOT_ONLY!=="minute"){
      await call("Emulation.setDeviceMetricsOverride",{width:1440,height:1100,deviceScaleFactor:1,mobile:false});
      await evaluate("document.getElementById('trackMapSection').scrollIntoView({block:'start',behavior:'instant'})");await wait(180);await capture("track-map-desktop");
      await evaluate("document.getElementById('timelineSection').scrollIntoView({block:'start',behavior:'instant'})");await wait(180);await capture("track-map-timeline");
      await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});await evaluate("document.getElementById('trackMapSection').scrollIntoView({block:'start',behavior:'instant'})");await wait(180);await capture("track-map-mobile");
    }
    await evaluate("document.getElementById('minuteJump').value=1;document.getElementById('minuteGo').click()");
    assert.ok(await evaluate("document.getElementById('minuteDetail').textContent.includes('Synthetic reference B')"));
    const minuteText=await grab("minuteExport",false);
    assert.ok(minuteText.includes("MINUTO 1")&&minuteText.includes("MINUTO 2")&&minuteText.includes("PRÁCTICA MANUAL")&&minuteText.includes("AVISO DEL INFORME"));
    assert.ok(!minuteText.includes("Synthetic reference")&&!minuteText.includes("Fictitious Artist"));
    if(process.env.NEBOA_SCREENSHOT_DIR){
      await call("Emulation.setDeviceMetricsOverride",{width:1440,height:1100,deviceScaleFactor:1,mobile:false});
      await evaluate("document.getElementById('mentorGenre').value='techno';document.getElementById('mentorGenre').dispatchEvent(new Event('change'));document.getElementById('mentorGoal').value='flow';document.getElementById('mentorGoal').dispatchEvent(new Event('change'));document.getElementById('minuteSection').scrollIntoView({block:'start',behavior:'instant'})");await wait(150);await capture("minute-coach-desktop");
      await evaluate("document.getElementById('mentorGenre').value='tech-house';document.getElementById('mentorGenre').dispatchEvent(new Event('change'));document.getElementById('mentorGoal').value='bass';document.getElementById('mentorGoal').dispatchEvent(new Event('change'));document.getElementById('minuteSection').scrollIntoView({block:'start',behavior:'instant'})");await wait(150);await capture("minute-coach-house");
      await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});
      await evaluate("document.getElementById('minuteSection').scrollIntoView({block:'start',behavior:'instant'})");await wait(150);await capture("minute-coach-mobile");
      await evaluate("document.querySelector('.minute-tip').scrollIntoView({block:'start',behavior:'instant'})");await wait(150);await capture("minute-coach-mobile-advice");
    }
    // A long generated report exercises paging and direct navigation without
    // opening a large recording. No private map or audio is retained.
    const long={...exported,durationSec:3905,summary:{...exported.summary},timeline:Array.from({length:196},(_,i)=>({...exported.timeline[0],startSec:i*20,endSec:Math.min(3905,(i+1)*20)})),findings:[],marks:[],reviewed:[],minuteReviewed:[64],sourceMode:"synthetic"};
    delete long.waveform;delete long.waveformBinSec;
    const longPath=path.join(profile,"long-synthetic-report.json");fs.writeFileSync(longPath,JSON.stringify(long));
    await evaluate("window.confirm=()=>true");
    await setFile("#reportFile",[longPath]);await until("document.getElementById('minuteCount').textContent==='66'");
    assert.equal(await evaluate("document.querySelectorAll('.minute-row').length"),15);
    await evaluate("document.getElementById('minuteNext').click()");
    assert.equal(await evaluate("document.querySelector('.minute-row').dataset.minute"),"15");
    await evaluate("document.getElementById('minuteJump').value=66;document.getElementById('minuteGo').click()");
    assert.equal(await evaluate("document.querySelector('.minute-row[aria-pressed=true]').dataset.minute"),"65");
    assert.ok(await evaluate("document.getElementById('minuteDetail').textContent.includes('tramo parcial')"));
    assert.ok(await evaluate("document.querySelector('.minute-listen').disabled"));
    await evaluate("document.getElementById('minuteFilter').value='done';document.getElementById('minuteFilter').dispatchEvent(new Event('change'))");
    assert.equal(await evaluate("document.querySelectorAll('.minute-row').length"),1);
    assert.equal(await evaluate("document.querySelector('.minute-row').dataset.minute"),"64");
    assert.deepEqual((await grab("exportReport")).minuteReviewed,[64]);
    await checkLayout("minute-report");
    // Real local synthetic WAVs with known gain difference. The original source
    // hashes are checked after both FFmpeg and browser use. Same method/context.
    const crypto=require("node:crypto"),hash=f=>crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
    const takes=[];
    for(const [name,gain] of [["baseline",1],["retake",0.5]]){
      const f=path.join(profile,name+".wav"),j=path.join(profile,name+".json");
      const made=spawnSync("ffmpeg",["-nostdin","-v","error","-f","lavfi","-i","sine=frequency=110:sample_rate=16000:duration=60","-af","volume="+gain,"-c:a","pcm_s16le",f]);
      assert.equal(made.status,0,String(made.stderr));const before=hash(f);
      const analysis=spawnSync(process.execPath,[path.join(root,"session-coach-cli.js"),f,"--profile","techno","--goal","bass"],{encoding:"utf8"});
      assert.equal(analysis.status,0,analysis.stderr);fs.writeFileSync(j,analysis.stdout);
      assert.equal(hash(f),before);takes.push({f,j,before});
    }
    await setFile("#sessionFile",[takes[1].f]);await until("Math.abs(document.getElementById('sessionAudio').duration-60)<.01");
    await setFile("#reportFile",[takes[1].j]);await until("document.getElementById('sessionStatus').textContent.includes('Informe importado con audio')");
    await setFile("#previousReport",[takes[0].j]);await until("!document.getElementById('retakeExport').disabled");
    const delta=await evaluate("Number(document.querySelector('#retakeResult tbody tr td:last-child').textContent)");
    assert.ok(Math.abs(delta+6.02)<.05,"Known gain delta: "+delta);
    const retakeText=await grab("retakeExport",false);assert.ok(retakeText.includes("Minuto anterior 1")&&retakeText.includes("Δ -6"));
    assert.ok(!retakeText.includes("baseline.wav")&&!retakeText.includes("retake.wav"));
    await checkLayout("retake");
    for(const take of takes)assert.equal(hash(take.f),take.before);
    await evaluate("document.getElementById('retakeAfter').value=2;document.getElementById('retakeAfter').dispatchEvent(new Event('input'))");
    assert.ok(await evaluate("document.getElementById('retakeExport').disabled"));
    await evaluate("document.getElementById('retakeGo').click()");
    assert.ok(await evaluate("document.getElementById('retakeResult').textContent.includes('fuera de la grabación')"));
    await evaluate("document.getElementById('retakeAfter').value=1;document.getElementById('retakeGo').click()");
    assert.ok(await evaluate("!document.getElementById('retakeExport').disabled"));
    if(process.env.NEBOA_SCREENSHOT_DIR){
      await call("Emulation.setDeviceMetricsOverride",{width:1440,height:1100,deviceScaleFactor:1,mobile:false});
      await evaluate("document.getElementById('retakePanel').scrollIntoView({block:'start',behavior:'instant'})");await wait(150);await capture("retake-desktop");
      await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});await evaluate("document.getElementById('retakePanel').scrollIntoView({block:'start',behavior:'instant'})");await wait(150);await capture("retake-mobile");
    }

    const pcm=path.join(profile,"generated-pcm16k.wav");
    const pcmMade=spawnSync("ffmpeg",["-nostdin","-v","error","-f","lavfi","-i","sine=frequency=110:sample_rate=16000:duration=21","-c:a","pcm_s16le",pcm]);
    assert.equal(pcmMade.status,0,String(pcmMade.stderr));
    await setFile("#sessionFile",[pcm]);await until("Math.abs(document.getElementById('sessionAudio').duration-21)<.01");
    await evaluate("document.getElementById('pcmWavMode').checked=true;document.getElementById('analyzeSession').click()");
    await until("document.getElementById('sessionStatus').textContent.includes('Análisis finalizado')");
    const pcmReport=await grab("exportReport");assert.equal(pcmReport.analysisMode,"pcm16k-wav");
    assert.equal(pcmReport.structure.revision,"structure-candidates-v1");
    assert.deepEqual(errors,[]);
    const remote=requests.filter(u=>!u.startsWith("blob:")&&!u.startsWith("data:")&&new URL(u).origin!==new URL(base).origin);
    assert.deepEqual(remote,[]);
    console.log(JSON.stringify({browser:"Chrome headless",demo,actualSyntheticWav:audio,markExport:true,compare:true,importSanitized:true,externalRequests:remote.length,jsExceptions:errors.length,layout,zoom:true,seek:true,playback:true,loop:true,filter:true,waveform:true,compactSource:true,mobileMetricToggle:true,keyboardSeek:true,manualAB:true,reviewProgress:true,chartModes:true,csv:true,stalledDecodeCancellation:true,decoderTimeout:true,genreMentor:true,techHouseDemoBpm:house.bpm,phraseLab:true,localBrief:true,trackMap:true,mapImportRoundtrip:true,mapPrivacy:true,minuteCoach:true,minutePreview:true,minuteReportPrivacy:true,minutePaging:true,retakeLab:true,knownGainDeltaDb:delta,sourceAudioUnchanged:true,structuralCandidates:true,historyImport:true,localMentorPlanContract:true,pcmWavFallback:true}));
  }finally{if(ws)ws.close();chrome.kill();await new Promise(r=>server.close(r));await wait(500);fs.rmSync(profile,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;server.close();});
