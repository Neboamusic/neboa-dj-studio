"use strict";
// Optional real-recording interoperability test. Explicit local file/report only.
// No publication or screenshots. Never logs paths or track/diary fields.
const fs=require("node:fs"),path=require("node:path"),http=require("node:http"),crypto=require("node:crypto"),assert=require("node:assert/strict");
const {spawn}=require("node:child_process");
const root=path.resolve(__dirname,".."),audio=process.env.NEBOA_AUDIO,reportFile=process.env.NEBOA_REPORT;
if(!audio||!reportFile){console.error("Set NEBOA_AUDIO and NEBOA_REPORT to the corresponding authorized local files.");process.exit(2);}
const report=JSON.parse(fs.readFileSync(reportFile,"utf8"));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function hash(file){const h=crypto.createHash("sha256");for await(const b of fs.createReadStream(file))h.update(b);return h.digest("hex");}
const profile=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"neboa-private-chrome-"));
const allowed=new Set(["session-coach.html","core.js","session-coach-ui.js","session-coach-core.js","session-coach-worker.js","session-coach.css","site.webmanifest","assets/neboa-avatar.jpg"]);
const types={".html":"text/html",".css":"text/css",".js":"application/javascript",".webmanifest":"application/manifest+json",".jpg":"image/jpeg"};
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,"http://127.0.0.1").pathname.slice(1)||"session-coach.html";
 if(!allowed.has(name)){res.writeHead(404);res.end();return;}
 res.setHeader("Content-Type",types[path.extname(name)]||"application/octet-stream");res.end(fs.readFileSync(path.join(root,name)));
});
(async()=>{
 let chrome,ws;
 try{
  const before=await hash(audio),beforeReport=await hash(reportFile);
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const base="http://127.0.0.1:"+server.address().port;
  const bin=process.env.CHROME_BIN||(process.platform==="darwin"?"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome":"google-chrome");
  chrome=spawn(bin,["--headless=new","--no-first-run","--no-default-browser-check","--disable-sync","--disable-background-networking","--disable-component-update","--disable-extensions","--remote-debugging-port=0","--user-data-dir="+profile,base+"/session-coach.html"],{stdio:"ignore"});
  let port="",page;
  for(let i=0;i<100;i++){const f=path.join(profile,"DevToolsActivePort");if(fs.existsSync(f))port=fs.readFileSync(f,"utf8").split("\n")[0];if(/^\d+$/.test(port))break;await wait(100);}
  assert.ok(/^\d+$/.test(port),"Chrome endpoint unavailable");
  for(let i=0;i<120&&!page;i++){try{page=(await (await fetch("http://127.0.0.1:"+port+"/json/list")).json()).find(p=>p.type==="page"&&p.url.startsWith(base));}catch(e){}if(!page)await wait(100);}
  assert.ok(page,"Chrome page unavailable");ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener("open",resolve,{once:true});ws.addEventListener("error",reject,{once:true});});
  let id=0;const pending=new Map(),errors=[],requests=[];
  ws.addEventListener("message",e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){clearTimeout(p.timer);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}}else if(m.method==="Runtime.exceptionThrown")errors.push(m.params.exceptionDetails.text);else if(m.method==="Network.requestWillBeSent")requests.push(m.params.request.url);});
  const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id,timer=setTimeout(()=>reject(Error("CDP timeout: "+method)),15000);pending.set(n,{resolve,reject,timer});ws.send(JSON.stringify({id:n,method,params}));});
  const evaluate=async(expression)=>{const r=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true,userGesture:true});if(r.exceptionDetails)throw Error("Browser expression failed.");return r.result.value;};
  const until=async(expr)=>{for(let i=0;i<150;i++){if(await evaluate(expr))return;await wait(100);}throw Error("Private workflow timeout: "+expr);};
  await call("Runtime.enable");await call("Network.enable");await call("DOM.enable");
  await until("document.readyState==='complete'&&typeof SessionCoach==='object'");
  const doc=await call("DOM.getDocument");
  const setFile=async(selector,file)=>{const q=await call("DOM.querySelector",{nodeId:doc.root.nodeId,selector});await call("DOM.setFileInputFiles",{nodeId:q.nodeId,files:[file]});};
  await setFile("#sessionFile",audio);
  await until("Number.isFinite(document.getElementById('sessionAudio').duration)");
  await setFile("#reportFile",reportFile);
  await until("document.getElementById('sessionStatus').textContent.includes('Informe importado con audio')");
  const minutes=Math.ceil(report.durationSec/60);
  assert.equal(await evaluate("Number(document.getElementById('minuteCount').textContent)"),minutes);
  assert.equal(await evaluate("document.querySelectorAll('#windowRows tr').length"),report.timeline.length);
  assert.ok(await evaluate("!document.getElementById('playPause').disabled"));
  if(report.originalLoudness)assert.ok(await evaluate("!document.getElementById('originalLoudness').hidden"));
  const target=Math.max(0,Math.min(minutes-1,Math.floor(minutes/2)));
  await evaluate("document.getElementById('minuteJump').value="+(target+1)+";document.getElementById('minuteGo').click()");
  assert.equal(await evaluate("Number(document.getElementById('minuteJump').value)"),target+1);
  await evaluate("document.querySelector('.minute-listen').click()");
  await until("!document.getElementById('sessionAudio').paused && document.getElementById('sessionAudio').currentTime>"+(target*60+.3));
  await evaluate("document.getElementById('playPause').click()");
  assert.ok(await evaluate("document.getElementById('sessionAudio').paused"));
  const text=await evaluate("(async()=>{let saved;const old=URL.createObjectURL,click=HTMLAnchorElement.prototype.click;URL.createObjectURL=b=>{saved=b;return 'blob:test'};HTMLAnchorElement.prototype.click=()=>{};document.getElementById('minuteExport').click();URL.createObjectURL=old;HTMLAnchorElement.prototype.click=click;return await saved.text()})()");
  assert.ok(text.includes("MINUTO "+minutes));
  if(report.structure?.changes.length)assert.ok(text.includes("CAMBIO FINO CANDIDATO"));
  if(report.originalLoudness)assert.ok(text.includes("dBTP"));
  assert.ok(!text.includes(path.basename(audio)));
  const remote=requests.filter(u=>/^https?:/.test(u)&&new URL(u).origin!==base);
  assert.deepEqual(remote,[]);assert.deepEqual(errors,[]);
  assert.equal(await hash(audio),before);assert.equal(await hash(reportFile),beforeReport);
  console.log(JSON.stringify({realRecording:true,durationSec:report.durationSec,minutes,windows:report.timeline.length,localPlayback:true,minuteTextExport:true,originalLoudness:!!report.originalLoudness,sourceUnchanged:true,reportUnchanged:true,externalRequests:remote.length,jsExceptions:errors.length}));
 }finally{if(ws)ws.close();if(chrome)chrome.kill();await new Promise(r=>server.close(r));await wait(500);fs.rmSync(profile,{recursive:true,force:true});}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
