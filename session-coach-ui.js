"use strict";
(()=>{
  const $=id=>document.getElementById(id);
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const media=$("sessionAudio"),status=$("sessionStatus"),progress=$("sessionProgress");
  const MAX_BYTES=220*1024*1024,MAX_SECONDS=45*60;
  let file=null,url=null,report=null,marks=[],job=0,busy=false,previous=null;
  let cursor=0,zoom=1,viewStart=0,selected=null,loop=false,demo=false,activeReportMode="MEDICIÓN LOCAL",chartFrame=0;
  const types={level:"NIVEL",energy:"ENERGÍA",bass:"GRAVES",tempo:"TEMPO",pulse:"PULSO"};
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const duration=()=>report?.durationSec||0;
  const playable=()=>!!url&&Number.isFinite(media.duration)&&!!report;
  const timeRange=()=>[viewStart,viewStart+duration()/zoom];
  const seek=(seconds,{fromMedia=false}={})=>{
    if(!report)return;
    cursor=clamp(Number(seconds)||0,0,duration());
    if(!fromMedia&&loop&&selected&&(cursor<selected.startSec||cursor>selected.endSec)){loop=false;updateTransport();}
    if(!fromMedia&&playable())media.currentTime=clamp(cursor,0,media.duration);
    const [a,b]=timeRange();if(cursor<a||cursor>b)viewStart=clamp(cursor-duration()/zoom/2,0,duration()-duration()/zoom);
    $("seekPosition").value=cursor;$("playPosition").textContent=time(cursor);$("cursorTime").textContent=time(cursor);
    const w=report.timeline.find(v=>cursor>=v.startSec&&cursor<v.endSec)||report.timeline[report.timeline.length-1];
    if(w){const fields=[["VENTANA",time(w.startSec)+"–"+time(w.endSec)],["BPM",display(w.bpm)],["RMS",display(w.rmsDbfs," dBFS")],["GRAVES",w.lowBandRatio===null?"—":Math.round(w.lowBandRatio*100)+"%"]];
      const box=$("cursorReadout"),key=String(w.startSec);
      if(box.dataset.window!==key){box.dataset.window=key;box.replaceChildren(...fields.map(([k,v])=>{const a=el("span");a.append(el("small",k),el("b",v));return a;}));}
    }
    $("markCurrent").disabled=false;scheduleDraw();
  };
  function scheduleDraw(){if(chartFrame)return;chartFrame=requestAnimationFrame(()=>{chartFrame=0;if(report)draw(report);});}
  function playSafe(){return media.play().catch(e=>{if(e.name!=="AbortError")msg("No se pudo reproducir: "+e.message);});}
  function sourceExpanded(expanded){
    const summary=$("sourceSummary"),body=$("sourceExpanded"),panel=$("sourcePanel");
    summary.hidden=!report;body.hidden=!expanded;panel.classList.toggle("source-compact",!expanded);
    $("sourceEdit").setAttribute("aria-expanded",String(expanded));
    $("sourceEdit").textContent=expanded?"Cerrar ajustes −":"Cambiar origen ＋";
  }
  function updateTransport(){
    $("playPause").disabled=!playable();$("playPause").textContent=media.paused?"▶":"Ⅱ";
    $("playPause").setAttribute("aria-label",media.paused?"Reproducir":"Pausar");
    $("listenFinding").disabled=!playable()||!selected;$("loopRegion").disabled=!playable()||!selected||selected.endSec<=selected.startSec;$("loopRegion").setAttribute("aria-pressed",String(loop));
  }
  function setZoom(z){if(!report)return;zoom=clamp(z,1,16);viewStart=clamp(cursor-duration()/zoom/2,0,duration()-duration()/zoom);$("zoomLabel").textContent=zoom+"×";scheduleDraw();}
  const chartGeometry=canvas=>{
    const width=Math.max(200,canvas.clientWidth),height=Math.max(90,canvas.clientHeight),left=width<480?39:48,right=width-(width<480?38:48);
    return {width,height,left,right,span:Math.max(1,right-left)};
  };
  function prepareCanvas(canvas){
    const g=chartGeometry(canvas),dpr=Math.min(2,window.devicePixelRatio||1);
    const pw=Math.round(g.width*dpr),ph=Math.round(g.height*dpr);
    if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
    const ctx=canvas.getContext("2d");if(ctx)ctx.setTransform(dpr,0,0,dpr,0,0);return {ctx,...g};
  }
  function syntheticWav(pcm){
    const bytes=new ArrayBuffer(44+pcm.length*2),v=new DataView(bytes);
    const str=(at,x)=>{for(let i=0;i<x.length;i++)v.setUint8(at+i,x.charCodeAt(i));};
    str(0,"RIFF");v.setUint32(4,bytes.byteLength-8,true);str(8,"WAVE");str(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,SessionCoach.RATE,true);v.setUint32(28,SessionCoach.RATE*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,"data");v.setUint32(40,pcm.length*2,true);
    for(let i=0;i<pcm.length;i++)v.setInt16(44+i*2,Math.round(clamp(pcm[i],-1,1)*32767),true);
    return new Blob([bytes],{type:"audio/wav"});
  }
  function waveform(buffer){
    const l=buffer.getChannelData(0),r=buffer.numberOfChannels>1?buffer.getChannelData(1):null;
    const count=Math.min(2400,Math.max(240,Math.ceil(buffer.duration*10))),peaks=new Array(count).fill(0);
    for(let i=0;i<l.length;i++){const j=Math.min(count-1,Math.floor(i*count/l.length));peaks[j]=Math.max(peaks[j],Math.abs(l[i]),r?Math.abs(r[i]):0);}
    return peaks.map(v=>Math.round(clamp(v,0,1)*1000)/1000);
  }
  const time=s=>{const n=Math.max(0,Math.floor(s)),m=Math.floor(n/60),ss=String(n%60).padStart(2,"0");return m>=60?Math.floor(m/60)+":"+String(m%60).padStart(2,"0")+":"+ss:m+":"+ss;};
  const display=(v,suffix="")=>v===null||v===undefined?"—":String(v)+suffix;
  const msg=s=>{status.textContent=s;};
  function enable(){ $("sourceEdit").disabled=busy;$("sessionFile").disabled=busy;$("analyzeSession").disabled=busy||!file;$("cancelAnalysis").disabled=!busy;$("cancelAnalysis").hidden=!busy;$("demoSession").disabled=busy;$("reportFile").disabled=busy;$("exportReport").disabled=busy||!report;$("markCurrent").disabled=!report;updateTransport(); }
  function cancel(){if(!busy)return;job++;$("cancelAnalysis").disabled=true;msg("Cancelando. La decodificación del navegador puede tardar en finalizar.");}
  function start(){if(busy)return null;sourceExpanded(true);busy=true;const id=++job;progress.hidden=false;progress.value=0;enable();return id;}
  const alive=id=>{if(id!==job)throw Error("cancelled");};
  function end(id,message){busy=false;progress.hidden=true;msg(id===job?message:"Análisis cancelado. No se ha modificado el audio.");enable();}
  function meta(){return new Promise((resolve,reject)=>{
    if(Number.isFinite(media.duration))return resolve(media.duration);
    if(media.error)return reject(Error("Formato no compatible con el navegador. Usa el CLI local."));
    const onload=()=>{cleanup();resolve(media.duration);},onerror=()=>{cleanup();reject(Error("No se pudo leer la duración del archivo."));};
    const timer=setTimeout(()=>{cleanup();reject(Error("No se pudo verificar duración. Usa el CLI local."));},12000);
    function cleanup(){clearTimeout(timer);media.removeEventListener("loadedmetadata",onload);media.removeEventListener("error",onerror);}
    media.addEventListener("loadedmetadata",onload,{once:true});media.addEventListener("error",onerror,{once:true});
  });}
  function choose(f){
    if(busy)cancel();
    if(url)URL.revokeObjectURL(url);
    media.pause();media.removeAttribute("src");media.load();media.hidden=true;url=null;file=f||null;
    report=null;marks=[];previous=null;cursor=0;zoom=1;viewStart=0;selected=null;loop=false;demo=false;$("coachResults").hidden=true;$("coachEmpty").hidden=false;
    $("workspace").classList.remove("has-report");sourceExpanded(true);
    $("fileName").textContent=file?file.name:"Arrastra un audio o selecciónalo desde tu equipo.";
    if(file){url=URL.createObjectURL(file);media.src=url;msg("Archivo local seleccionado: "+file.name);}
    else msg("Selecciona una grabación.");
    enable();
  }
  $("sourceEdit").addEventListener("click",()=>sourceExpanded($("sourceExpanded").hidden));
  $("moreMetrics").addEventListener("click",()=>{
    const collapsed=$("coachMetrics").classList.toggle("metrics-collapsed");
    $("moreMetrics").setAttribute("aria-expanded",String(!collapsed));
    $("moreMetrics").textContent=collapsed?"Más métricas ＋":"Menos métricas −";
  });
  $("sessionFile").addEventListener("change",()=>choose($("sessionFile").files[0]));
  media.addEventListener("loadedmetadata",enable);
  media.volume=.8;
  media.addEventListener("play",updateTransport);media.addEventListener("pause",updateTransport);media.addEventListener("ended",updateTransport);
  media.addEventListener("timeupdate",()=>{
    if(!report)return;
    if(loop&&selected&&media.currentTime>=selected.endSec){media.currentTime=selected.startSec;return;}
    seek(media.currentTime,{fromMedia:true});
  });
  function togglePlayback(){if(!playable())return;if(media.paused)playSafe();else media.pause();}
  $("playPause").addEventListener("click",togglePlayback);
  document.addEventListener("keydown",e=>{
    if(!report||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey||e.defaultPrevented||e.target?.closest?.("button,input,textarea,select,a,summary,[contenteditable]"))return;
    if(e.code==="Space"&&playable()){e.preventDefault();togglePlayback();}
    else if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();seek(cursor+(e.key==="ArrowLeft"?-5:5));}
  });
  $("back10").addEventListener("click",()=>seek(cursor-10));$("forward10").addEventListener("click",()=>seek(cursor+10));
  $("seekPosition").addEventListener("input",()=>seek($("seekPosition").value));
  $("playVolume").addEventListener("input",()=>{media.volume=Number($("playVolume").value);});
  $("zoomIn").addEventListener("click",()=>setZoom(zoom*2));$("zoomOut").addEventListener("click",()=>setZoom(zoom/2));$("zoomReset").addEventListener("click",()=>setZoom(1));
  $("loopRegion").addEventListener("click",()=>{if(!playable()||!selected)return;loop=!loop;if(loop)seek(selected.startSec);updateTransport();});
  const drop=$("dropzone");
  for(const name of ["dragenter","dragover"])drop.addEventListener(name,e=>{e.preventDefault();if(!busy)drop.classList.add("dragover");});
  for(const name of ["dragleave","drop"])drop.addEventListener(name,e=>{e.preventDefault();drop.classList.remove("dragover");});
  drop.addEventListener("drop",e=>{if(busy)return;const f=e.dataTransfer?.files?.[0];if(f){$("sessionFile").value="";choose(f);}});
  for(const id of ["waveCanvas","energyChart"])$(id).addEventListener("click",e=>{
    if(!report)return;const canvas=$(id),rect=canvas.getBoundingClientRect(),g=chartGeometry(canvas),fraction=clamp(((e.clientX-rect.left)/rect.width*g.width-g.left)/g.span,0,1);
    seek(viewStart+fraction*duration()/zoom);
  });
  $("findingFilter").addEventListener("change",()=>renderFindings());
  $("listenFinding").addEventListener("click",()=>{if(!selected||!playable())return;seek(selected.startSec);playSafe();});
  $("markFinding").addEventListener("click",()=>{if(!selected)return;$("markSecond").value=selected.startSec;$("markNote").value=selected.exercise.slice(0,400);$("markNote").focus();});
  window.addEventListener("resize",scheduleDraw);
  $("cancelAnalysis").addEventListener("click",cancel);
  const tick=()=>new Promise(r=>setTimeout(r,0));
  const options=()=>SessionCoach.settings({minBpm:$("minBpm").value,maxBpm:$("maxBpm").value});
  // One chunk at a time; transferred to a worker when available, otherwise
  // local main-thread chunks with yielding (e.g. file:// restrictions).
  async function processAudio(buffer,opts,id){
    let worker=null,request=null;
    try{
      if(location.protocol!=="file:"&&typeof Worker!=="undefined"){
        try{
          worker=new Worker("session-coach-worker.js");
          request=(data,transfer=[])=>new Promise((resolve,reject)=>{
            worker.onmessage=e=>e.data.type==="error"?reject(Error(e.data.message)):resolve(e.data);
            worker.onerror=e=>reject(Error(e.message||"Worker failed"));
            worker.postMessage(data,transfer);
          });
          await request({type:"init",settings:opts});
        }catch(e){if(worker)worker.terminate();worker=null;request=null;}
      }
      const core=worker?null:new SessionCoach.Analyzer(opts);
      const l=buffer.getChannelData(0),r=buffer.numberOfChannels>1?buffer.getChannelData(1):null;
      for(let pos=0;pos<l.length;pos+=160000){
        alive(id);
        const a=l.slice(pos,pos+160000),b=r?r.slice(pos,pos+160000):null;
        if(worker)await request({type:"chunk",left:a,right:b},b?[a.buffer,b.buffer]:[a.buffer]);
        else core.push(a,b||a);
        progress.value=Math.round(100*Math.min(l.length,pos+160000)/l.length);await tick();
      }
      alive(id);return worker?(await request({type:"finish"})).report:core.finish();
    }finally{if(worker)worker.terminate();}
  }
  $("analyzeSession").addEventListener("click",async()=>{
    if(!file||busy)return;
    const id=start();let context=null;
    try{
      const opts=options();if(file.size>MAX_BYTES)throw Error("Archivo superior a 220 MiB. Usa el CLI para sesiones largas.");
      const duration=await meta();alive(id);
      if(!Number.isFinite(duration)||duration<10||duration>MAX_SECONDS)throw Error("Se requieren 10 s–45 min. Usa el CLI local para sesiones largas.");
      const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error("Web Audio no disponible.");
      context=new C({sampleRate:SessionCoach.RATE});msg("Decodificando localmente…");
      const b=await context.decodeAudioData(await file.arrayBuffer());alive(id);
      if(b.sampleRate!==SessionCoach.RATE||b.duration>MAX_SECONDS||b.numberOfChannels>2)throw Error("Audio fuera de límites (16 kHz, mono/estéreo, 45 min). Usa el CLI.");
      msg("Midiendo el pulso y la energía…");
      const result=await processAudio(b,opts,id);alive(id);
      result.waveform=waveform(b);result.sourceMode="recording";activeReportMode="MEDICIÓN LOCAL";render(result,[]);end(id,"Análisis finalizado. Escucha los intervalos y guarda tu informe si quieres.");
    }catch(e){end(id,"No se pudo completar: "+e.message);}finally{if(context)await context.close().catch(()=>{});}
  });
  $("demoSession").addEventListener("click",async()=>{
    if(busy)return;choose(null);$("sessionFile").value="";
    const id=start();try{
      const opts=options(),core=new SessionCoach.Analyzer(opts),peaks=[],pcm=new Float32Array(SessionCoach.RATE*80);
      // Original synthetic tone bursts; no copyrighted music, no audio file.
      const bpm=(opts.minBpm+opts.maxBpm)/2;
      for(let sec=0;sec<80;sec++){
        alive(id);const a=new Float32Array(SessionCoach.RATE);
        for(let i=0;i<a.length;i++){const t=sec+i/a.length,p=(t*bpm/60)%1;const gain=sec<40?.5:.23;a[i]=gain*Math.exp(-p*16)*Math.sin(2*Math.PI*62*t);}
        core.push(a);pcm.set(a,sec*SessionCoach.RATE);
        for(let k=0;k<10;k++){let peak=0;for(let j=k*1600;j<(k+1)*1600;j++)peak=Math.max(peak,Math.abs(a[j]));peaks.push(Math.round(peak*1000)/1000);}
        progress.value=100*(sec+1)/80;await tick();
      }
      alive(id);const result=core.finish();result.waveform=peaks;result.sourceMode="synthetic";url=URL.createObjectURL(syntheticWav(pcm));media.src=url;demo=true;activeReportMode="DEMO SINTÉTICA";render(result,[]);end(id,"Demo sintética: los datos son de tonos generados, no de una sesión NEBØA.");
    }catch(e){end(id,e.message);}
  });
  // Untrusted JSON: strict finite values, schema and length caps; never innerHTML.
  function validate(r){
    const number=(x,min,max)=>typeof x==="number"&&Number.isFinite(x)&&x>=min&&x<=max;
    const nullable=(x,min,max)=>x===null||number(x,min,max);
    if(!r||r.schema!==SessionCoach.SCHEMA||r.analysisRateHz!==SessionCoach.RATE||r.windowSec!==20||!number(r.durationSec,10,86400)||!r.summary||!r.settings)throw Error("Informe incompatible.");
    SessionCoach.settings(r.settings);
    const s=r.summary;
    for(const k of ["rmsDbfs","samplePeakDbfs","stereoBalanceDb"])if(!number(s[k],-200,200))throw Error("Métrica no válida.");
    for(const [k,min,max] of [["nearFullScalePct",0,100],["energySpreadDb",0,200],["bpm",50,220],["pulseRegularity",0,1],["tempoCoveragePct",0,100]])if(!nullable(s[k],min,max))throw Error("Métrica no válida.");
    if(!Array.isArray(r.timeline)||!r.timeline.length||r.timeline.length>4321)throw Error("Timeline no válida.");
    let last=0;
    for(const w of r.timeline){if(!w||!number(w.startSec,0,r.durationSec)||!number(w.endSec,w.startSec,r.durationSec)||Math.abs(w.startSec-last)>.01||w.endSec<=w.startSec||w.endSec-w.startSec>20.01||!number(w.rmsDbfs,-200,200)||!number(w.samplePeakDbfs,-200,200)||!number(w.nearFullScalePct,0,100)||!nullable(w.lowBandRatio,0,1)||!nullable(w.bpm,50,220)||!nullable(w.regularity,0,1))throw Error("Ventana no válida.");last=w.endSec;}
    if(Math.abs(last-r.durationSec)>.01)throw Error("Duración incoherente.");
    if(!Array.isArray(r.findings)||r.findings.length>22000)throw Error("Avisos no válidos.");
    for(const f of r.findings){if(!f||!number(f.startSec,0,r.durationSec)||!number(f.endSec,f.startSec,r.durationSec)||typeof f.kind!=="string"||f.kind.length>24||typeof f.detail!=="string"||f.detail.length>600||typeof f.exercise!=="string"||f.exercise.length>600)throw Error("Aviso no válido.");}
    for(const k of ["exercises","limitations"])if(!Array.isArray(r[k])||r[k].length>20||r[k].some(x=>typeof x!=="string"||x.length>800))throw Error("Notas no válidas.");
    if(r.marks!==undefined&&(!Array.isArray(r.marks)||r.marks.length>500||r.marks.some(m=>!m||!number(m.second,0,r.durationSec)||typeof m.note!=="string"||m.note.length>400)))throw Error("Marcas no válidas.");
    if(r.sourceMode!==undefined&&!["synthetic","recording"].includes(r.sourceMode))throw Error("Origen del informe no válido.");
    if(r.waveform!==undefined&&(!Array.isArray(r.waveform)||r.waveform.length<1||r.waveform.length>2400||r.waveform.some(x=>!number(x,0,1))))throw Error("Forma de onda no válida.");
    // Retain only the documented schema, not arbitrary fields supplied in imported JSON.
    const pick=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
    return {schema:SessionCoach.SCHEMA,analysisRateHz:SessionCoach.RATE,windowSec:20,
      settings:SessionCoach.settings(r.settings),durationSec:r.durationSec,
      summary:pick(s,["rmsDbfs","samplePeakDbfs","nearFullScalePct","stereoBalanceDb","energySpreadDb","bpm","pulseRegularity","tempoCoveragePct"]),
      timeline:r.timeline.map(w=>pick(w,["startSec","endSec","rmsDbfs","samplePeakDbfs","nearFullScalePct","lowBandRatio","bpm","regularity"])),
      findings:r.findings.map(f=>pick(f,["startSec","endSec","kind","detail","exercise"])),
      exercises:r.exercises.slice(),limitations:r.limitations.slice(),...(r.waveform?{waveform:r.waveform.slice()}:{}),...(r.sourceMode?{sourceMode:r.sourceMode}:{}),marks:(r.marks||[]).map(m=>pick(m,["second","note"]))};
  }
  async function readReport(f){if(!f||f.size>16*1024*1024)throw Error("JSON ausente o demasiado grande.");return validate(JSON.parse(await f.text()));}
  $("reportFile").addEventListener("change",async()=>{try{const r=await readReport($("reportFile").files[0]);let linked=false;if(file&&r.sourceMode!=="synthetic"){try{const d=await meta();linked=Math.abs(d-r.durationSec)<=2;}catch(e){}}if(!linked){choose(null);$("sessionFile").value="";}activeReportMode=r.sourceMode==="synthetic"?"DEMO IMPORTADA":"INFORME IMPORTADO";demo=r.sourceMode==="synthetic";render(r,r.marks||[]);msg(linked?"Informe importado con audio de duración compatible. Comprueba que sea exactamente la misma grabación.":"Informe importado sin audio. Para escuchar, selecciona primero la grabación y vuelve a importar su JSON.");}catch(e){msg(e.message);}finally{$("reportFile").value="";}});
  function selectFinding(f,scroll=false){
    selected=f;loop=false;updateTransport();seek(f.startSec);
    const box=$("findingInspector");box.replaceChildren(el("div",time(f.startSec)+" — "+time(f.endSec),"inspector-time"),el("h3",types[f.kind]||f.kind),el("p",f.detail),el("p",f.exercise));
    $("markFinding").disabled=false;for(const b of $("coachFindings").querySelectorAll(".coach-finding")){const active=Number(b.dataset.finding)===report.findings.indexOf(f);b.classList.toggle("active",active);b.setAttribute("aria-pressed",String(active));}scheduleDraw();
    if(scroll)$("inspectorTitle").scrollIntoView({block:"nearest"});
  }
  function renderFindings(){
    if(!report)return;
    const category=$("findingFilter").value,all=report.findings.filter(f=>category==="all"||f.kind===category),box=$("coachFindings");
    $("findingCount").textContent=all.length;box.replaceChildren();
    if(!all.length)box.append(el("p",category==="all"?"No hay avisos según los umbrales configurados. Escucha y marca tus propias transiciones.":"No hay avisos de esta categoría.","compare-empty"));
    for(const f of all.slice(0,120)){
      const b=el("button",undefined,"coach-finding"+(f===selected?" active":""));b.type="button";b.dataset.finding=String(report.findings.indexOf(f));b.setAttribute("aria-pressed",String(f===selected));
      const main=el("span",undefined,"finding-main");main.append(el("span",types[f.kind]||f.kind,"finding-category"),el("span",f.detail,"finding-copy"));
      b.append(el("span",time(f.startSec)+"–"+time(f.endSec),"finding-time"),main,el("span","›","finding-arrow"));
      b.addEventListener("click",()=>selectFinding(f,true));box.append(b);
    }
    if(all.length>120)box.append(el("p","120 avisos visibles; exporta el JSON para consultar todos.","compare-empty"));
  }
  function render(r,notes){
    report=r;marks=notes.map(m=>({...m}));previous=null;cursor=0;zoom=1;viewStart=0;selected=null;loop=false;
    $("zoomLabel").textContent="1×";$("cursorReadout").dataset.window="";$("coachCompare").replaceChildren(el("p","Aún no hay una sesión anterior.","compare-empty"));$("previousReport").value="";
    $("coachResults").hidden=false;$("coachEmpty").hidden=true;
    $("reportTitle").textContent=demo?"Sesión de demostración":file?file.name:"Análisis de sesión";
    $("workspace").classList.add("has-report");
    $("sourceSummaryName").textContent=demo?"Demo de laboratorio":file?file.name:"Informe sin grabación";
    $("sourceSummaryMeta").textContent=time(r.durationSec)+" · "+(demo?"Audio sintético":file?"Audio local":"JSON importado");
    sourceExpanded(false);
    $("coachMetrics").classList.add("metrics-collapsed");$("moreMetrics").setAttribute("aria-expanded","false");$("moreMetrics").textContent="Más métricas ＋";
    $("reportMode").textContent=activeReportMode;$("seekPosition").max=r.durationSec;$("seekPosition").value=0;
    $("playDuration").textContent="/ "+time(r.durationSec);$("waveLabel").textContent=r.waveform?"FORMA DE ONDA · AMPLITUD REAL":"ENVOLVENTE RMS · SIN FORMA DE ONDA PCM";
    const s=r.summary;
    const fields=[["DURACIÓN",time(r.durationSec)],["BPM MEDIANO",display(s.bpm)],["RMS",display(s.rmsDbfs," dBFS")],["REGULARIDAD",display(s.pulseRegularity)],["COBERTURA TEMPO",display(s.tempoCoveragePct,"%")],["PICO MUESTRA",display(s.samplePeakDbfs," dBFS")],["CERCA DE ESCALA MÁX.",display(s.nearFullScalePct,"%")],["BALANCE L−R",display(s.stereoBalanceDb," dB")],["RANGO ENERGÍA",display(s.energySpreadDb," dB")]];
    $("coachMetrics").replaceChildren(...fields.map(([name,value])=>{const box=el("div",undefined,"coach-metric");box.append(el("small",name),el("strong",value));return box;}));
    const rows=r.timeline.map(w=>{const tr=el("tr");for(const v of [time(w.startSec)+"–"+time(w.endSec),display(w.rmsDbfs," dB"),w.lowBandRatio===null?"—":Math.round(w.lowBandRatio*100)+"%",display(w.bpm),display(w.regularity)])tr.append(el("td",v));return tr;});
    $("windowRows").replaceChildren(...rows);
    $("findingFilter").value="all";$("findingInspector").replaceChildren(el("p","Selecciona un momento de revisión para ver su contexto."));$("markFinding").disabled=true;
    renderFindings();if(r.findings.length){selectFinding(r.findings[0]);}$("coachExercises").replaceChildren(...r.exercises.map(x=>el("li",x)));
    $("coachLimits").replaceChildren(...r.limitations.map(x=>el("li",x)));
    $("markSecond").max=r.durationSec;$("markSecond").value=0;renderMarks();seek(0);enable();
  }
  function draw(r){
    const [start,end]=timeRange(),wave=prepareCanvas($("waveCanvas")),energy=prepareCanvas($("energyChart"));
    if(!wave.ctx||!energy.ctx)return;
    const px=(g,t)=>g.left+(t-start)/(end-start)*g.span;
    const renderBase=g=>{
      const c=g.ctx;c.clearRect(0,0,g.width,g.height);c.fillStyle="#10121a";c.fillRect(0,0,g.width,g.height);c.strokeStyle="#252735";c.lineWidth=1;c.font="10px monospace";c.textBaseline="middle";
      const divisions=g.width<480?4:8;
      for(let i=0;i<=divisions;i++){const x=g.left+i*g.span/divisions;c.beginPath();c.moveTo(x,0);c.lineTo(x,g.height);c.stroke();}
      c.save();c.beginPath();c.rect(g.left,0,g.span,g.height);c.clip();
      for(const f of r.findings.slice(0,3000)){if(f.endSec<start||f.startSec>end)continue;c.fillStyle=f===selected?"rgba(187,173,255,.19)":"rgba(241,191,128,.065)";c.fillRect(px(g,f.startSec),0,Math.max(1,px(g,f.endSec)-px(g,f.startSec)),g.height);}
      c.restore();
    };
    renderBase(wave);renderBase(energy);
    const wc=wave.ctx,mid=wave.height/2,amp=Math.max(1,mid-6);
    wc.save();wc.beginPath();wc.rect(wave.left,0,wave.span,wave.height);wc.clip();wc.strokeStyle="#49425e";wc.beginPath();wc.moveTo(wave.left,mid);wc.lineTo(wave.right,mid);wc.stroke();
    if(r.waveform){
      const samples=r.waveform;for(let i=0;i<samples.length;i++){const t=(i+.5)/samples.length*r.durationSec;if(t<start||t>end)continue;const x=px(wave,t),a=samples[i]*amp;wc.strokeStyle=t<=cursor?"#d4c9ff":"#8878c7";wc.lineWidth=Math.max(.65,Math.min(4,wave.span/samples.length*zoom*.72));wc.beginPath();wc.moveTo(x,mid-a);wc.lineTo(x,mid+a);wc.stroke();}
    }else{
      wc.fillStyle="#8878c7";for(const w of r.timeline){const a=Math.pow(10,w.rmsDbfs/20)*amp;wc.fillRect(px(wave,w.startSec),mid-a,Math.max(1,px(wave,w.endSec)-px(wave,w.startSec)),a*2);}
    }
    wc.restore();wc.fillStyle="#818599";wc.font="10px monospace";wc.fillText("AMP",6,13);
    const c=energy.ctx,top=13,bottom=energy.height-25,min=Math.min(-36,...r.timeline.map(v=>Math.max(-80,Math.floor(v.rmsDbfs/10)*10))),max=0;
    for(let d=Math.ceil(min/10)*10;d<=max;d+=10){const y=bottom-(d-min)/(max-min)*(bottom-top);c.strokeStyle="#252735";c.beginPath();c.moveTo(energy.left,y);c.lineTo(energy.right,y);c.stroke();c.fillStyle="#a6a8bb";c.fillText(d+" dB",4,y);}
    for(const v of [0,.5,1]){c.fillStyle="#8ce5d2";c.fillText(Math.round(v*100)+"%",energy.right+4,bottom-v*(bottom-top));}
    const divisions=energy.width<480?4:8;for(let i=0;i<=divisions;i++){const x=energy.left+energy.span*i/divisions;c.fillStyle="#a6a8bb";c.fillText(time(start+(end-start)*i/divisions),Math.min(energy.width-40,x-13),energy.height-11);}
    c.save();c.beginPath();c.rect(energy.left,0,energy.span,bottom);c.clip();
    const trace=(get,color)=>{c.strokeStyle=color;c.lineWidth=1.7;c.beginPath();let active=false;for(const win of r.timeline){const v=get(win);if(v===null){active=false;continue;}const x=px(energy,(win.startSec+win.endSec)/2),y=bottom-clamp(v,0,1)*(bottom-top);if(active)c.lineTo(x,y);else{c.moveTo(x,y);active=true;}}c.stroke();};
    trace(v=>(v.rmsDbfs-min)/(max-min),"#bbadff");trace(v=>v.lowBandRatio,"#8ce5d2");c.restore();
    for(const g of [wave,energy]){const ctx=g.ctx,height=g===wave?wave.height:bottom;if(cursor>=start&&cursor<=end){ctx.strokeStyle="#f2eefe";ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(px(g,cursor),0);ctx.lineTo(px(g,cursor),height);ctx.stroke();}for(const m of marks){if(m.second<start||m.second>end)continue;ctx.fillStyle="#f1bf80";ctx.fillRect(px(g,m.second)-1,0,3,7);}}
  }
  $("markCurrent").addEventListener("click",()=>{$("markSecond").value=Math.round(cursor*10)/10;});
  $("addMark").addEventListener("click",()=>{
    if(!report)return;const second=Number($("markSecond").value),note=$("markNote").value.trim();
    if(!Number.isFinite(second)||second<0||second>report.durationSec||!note||marks.length>=500){msg("Indica un segundo válido y una nota (hasta 500 marcas).");return;}
    marks.push({second,note});$("markNote").value="";renderMarks();
  });
  function renderMarks(){
    $("markCount").textContent=marks.length;
    $("coachMarks").replaceChildren(...marks.map((m,i)=>{const row=el("li"),label=el("span",time(m.second)+" · "+m.note),b=el("button","Quitar","button compact secondary");b.type="button";b.addEventListener("click",()=>{marks.splice(i,1);renderMarks();});row.append(label,b);return row;}));scheduleDraw();
  }
  $("exportReport").addEventListener("click",()=>{
    if(!report)return;
    const blob=new Blob([JSON.stringify({...report,marks},null,2)],{type:"application/json"}),u=URL.createObjectURL(blob),a=el("a");a.href=u;a.download="neboa-session-report.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
  });
  $("previousReport").addEventListener("change",async()=>{
    try{
      if(!report)return;previous=await readReport($("previousReport").files[0]);const box=$("coachCompare");box.replaceChildren();
      if(previous.settings.minBpm!==report.settings.minBpm||previous.settings.maxBpm!==report.settings.maxBpm)box.append(el("p","Rangos BPM distintos: comparación del pulso y tempo no directamente equivalente."));
      const table=el("table"),header=el("tr");for(const x of ["Métrica","Anterior","Actual","Cambio"])header.append(el("th",x));const thead=el("thead");thead.append(header);table.append(thead);const body=el("tbody");
      for(const [key,name] of [["rmsDbfs","RMS (dBFS)"],["energySpreadDb","Rango energético (dB)"],["nearFullScalePct","Cerca de escala (%)"],["stereoBalanceDb","Balance L−R (dB)"],["bpm","BPM"],["pulseRegularity","Regularidad"]]){
        const a=previous.summary[key],b=report.summary[key],delta=a===null||b===null?"—":(b-a>0?"+":"")+(b-a).toFixed(2),tr=el("tr");for(const x of [name,display(a),display(b),delta])tr.append(el("td",x));body.append(tr);
      }table.append(body);box.append(table);
    }catch(e){$("coachCompare").replaceChildren(el("p",e.message));}
  });
  document.querySelectorAll('.studio-nav a[href^="#"]').forEach(a=>a.addEventListener("click",e=>{
    if(a.getAttribute("href")!=="#workspace"&&!report){e.preventDefault();$("inputTitle").scrollIntoView({block:"center"});msg("Abre una grabación o prueba la demo para acceder al análisis.");}
  }));
  enable();
})();
