"use strict";
(()=>{
  const $=id=>document.getElementById(id);
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const media=$("sessionAudio"),status=$("sessionStatus"),progress=$("sessionProgress");
  const MAX_BYTES=220*1024*1024,MAX_SECONDS=45*60;
  let file=null,url=null,report=null,marks=[],job=0,busy=false,previous=null,abortPending=null;
  let cursor=0,zoom=1,viewStart=0,selected=null,loop=false,demo=false,activeReportMode="MEDICIÓN LOCAL",chartFrame=0,loopIn=null,loopOut=null,reviewed=new Set(),chartMode="energy",findingPage=0;
  let context=SessionCoach.coachContext({genre:"techno"});
  let trackMap=[],mapSelected=-1,mapEditing=-1,historyLists=[];
  let minutes=[],minuteSelected=0,minutePage=0,minuteDone=new Set(),previewEnd=null,retake=null;
  const types={level:"NIVEL",energy:"ENERGÍA",bass:"GRAVES",tempo:"TEMPO",pulse:"PULSO"};
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const duration=()=>report?.durationSec||0;
  const playable=()=>!!url&&Number.isFinite(media.duration)&&!!report;
  const validRange=()=>loopIn!==null&&loopOut!==null&&loopOut-loopIn>=1;
  function setRange(a,b){
    if(a!==null)a=clamp(a,0,duration());if(b!==null)b=clamp(b,0,duration());
    previewEnd=null;loop=false;loopIn=a;loopOut=b;
    $("rangeLabel").textContent=validRange()?time(a)+" – "+time(b)+" · "+(b-a).toFixed(1)+" s":a===null&&b===null?"Sin intervalo":a===null?"A pendiente · B "+time(b):b===null?"A "+time(a)+" · B pendiente":"B debe estar al menos 1 s después de A";
    $("rangeHint").textContent=validRange()?playable()?"Activa Loop para repetir el rango A/B. Ajuste aproximado del reproductor.":"Rango definido. Vincula el audio original para reproducirlo.":"Elige un aviso o sitúa el cursor y fija A y B para ensayar cualquier tramo.";
    updateTransport();scheduleDraw();
  }
  const timeRange=()=>[viewStart,viewStart+duration()/zoom];
  const seek=(seconds,{fromMedia=false}={})=>{
    if(!report)return;
    if(!fromMedia)previewEnd=null;
    cursor=clamp(Number(seconds)||0,0,duration());
    if(!fromMedia&&loop&&validRange()&&(cursor<loopIn||cursor>=loopOut)){loop=false;updateTransport();}
    if(!fromMedia&&playable())media.currentTime=clamp(cursor,0,media.duration);
    const [a,b]=timeRange();if(cursor<a||cursor>b)viewStart=clamp(cursor-duration()/zoom/2,0,duration()-duration()/zoom);
    $("seekPosition").value=cursor;$("playPosition").textContent=time(cursor);$("cursorTime").textContent=time(cursor);
    const w=report.timeline.find(v=>cursor>=v.startSec&&cursor<v.endSec)||report.timeline[report.timeline.length-1];
    if(w){const fields=[["VENTANA",time(w.startSec)+"–"+time(w.endSec)],["BPM",display(w.bpm)],["RMS",display(w.rmsDbfs," dBFS")],["GRAVES",w.lowBandRatio===null?"—":Math.round(w.lowBandRatio*100)+"%"]];
      const box=$("cursorReadout"),key=String(w.startSec);
      if(box.dataset.window!==key){box.dataset.window=key;box.replaceChildren(...fields.map(([k,v])=>{const a=el("span");a.append(el("small",k),el("b",v));return a;}));}
    }
    updateMapCursor();$("markCurrent").disabled=false;scheduleDraw();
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
    $("rangeHint").textContent=validRange()?playable()?"Activa Loop para repetir el rango A/B. Ajuste aproximado del reproductor.":"Rango definido. Vincula el audio original para reproducirlo.": "Elige un aviso o sitúa el cursor y fija A y B para ensayar cualquier tramo.";
    const minuteListen=$("minuteDetail").querySelector(".minute-listen");if(minuteListen)minuteListen.disabled=busy||!playable();
    $("listenFinding").disabled=!playable()||!selected;$("loopRegion").disabled=!playable()||!validRange();$("loopRegion").setAttribute("aria-pressed",String(loop));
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
  const time=s=>{const n=Math.max(0,Math.floor(s)),m=Math.floor(n/60),ss=String(n%60).padStart(2,"0");return m>=60?Math.floor(m/60)+":"+String(m%60).padStart(2,"0")+":"+ss:m+":"+ss;};
  const display=(v,suffix="")=>v===null||v===undefined?"—":String(v)+suffix;
  const msg=s=>{status.textContent=s;};
  function enable(){ $("localPlanFile").disabled=busy;$("pcmWavMode").disabled=busy;$("historyFile").disabled=busy;$("historyPlaylist").disabled=busy||!historyLists.length;$("historyTrack").disabled=busy||!historyLists.length;$("historyUse").disabled=busy||!historyLists.length||$("historyTrack").value==="";$("sourceEdit").disabled=busy;$("sourceGenre").disabled=busy;for(const id of ["mentorGenre","mentorSlot","mentorGoal","exportCoachBrief","mapFile","mapAdd","mapDemo","mapUseCursor","mapCancelEdit","minuteExport","minuteGo","minuteFilter"])$(id).disabled=busy;$("sessionFile").disabled=busy;$("analyzeSession").disabled=busy||!file;$("cancelAnalysis").disabled=!busy;$("cancelAnalysis").hidden=!busy;$("demoSession").disabled=busy;$("reportFile").disabled=busy;$("exportReport").disabled=busy||!report;$("exportPracticeCSV").disabled=busy||!report;$("mapExport").disabled=busy||!report||!trackMap.length;$("markCurrent").disabled=!report;updateTransport(); }
  function cancel(){if(!busy)return;job++;$("cancelAnalysis").disabled=true;msg("Cancelando el análisis…");if(abortPending)abortPending();}
  function start(){if(busy)return null;previewEnd=null;media.pause();sourceExpanded(true);busy=true;const id=++job;progress.hidden=false;progress.value=0;enable();return id;}
  const alive=id=>{if(id!==job)throw Error("cancelled");};
  function guard(id,promise,ms,message){
    alive(id);
    return new Promise((resolve,reject)=>{
      let done=false;
      const finish=(error,value)=>{
        if(done)return;done=true;clearTimeout(timer);if(abortPending===abort)abortPending=null;
        if(error)reject(error);else resolve(value);
      };
      const abort=()=>finish(Error("cancelled"));
      const timer=setTimeout(()=>finish(Error(message)),ms);
      abortPending=abort;
      Promise.resolve(promise).then(v=>finish(null,v),e=>finish(e));
      if(id!==job)abort();
    });
  }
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
    previewEnd=null;if(url)URL.revokeObjectURL(url);
    media.pause();media.removeAttribute("src");media.load();media.hidden=true;url=null;file=f||null;
    historyReset();clearLocalPlan();report=null;minutes=[];minuteSelected=0;minutePage=0;minuteDone=new Set();trackMap=[];mapSelected=-1;mapEditing=-1;marks=[];previous=null;retake=null;$("retakePanel").hidden=true;$("retakeAfter").value=1;$("retakeResult").replaceChildren();$("retakeExport").disabled=true;cursor=0;zoom=1;viewStart=0;selected=null;loop=false;loopIn=null;loopOut=null;reviewed=new Set();demo=false;$("coachResults").hidden=true;$("coachEmpty").hidden=false;
    $("workspace").classList.remove("has-report");sourceExpanded(true);
    $("fileName").textContent=file?file.name:"Arrastra un audio o selecciónalo desde tu equipo.";
    if(file){url=URL.createObjectURL(file);media.src=url;msg("Archivo local seleccionado: "+file.name);}
    else msg("Selecciona una grabación.");
    enable();
  }
  function syncContext(c){
    context=SessionCoach.coachContext(c);
    $("sourceGenre").value=context.genre;$("mentorGenre").value=context.genre;$("mentorSlot").value=context.slot;$("mentorGoal").value=context.goal;
    const g=SessionCoach.GENRES[context.genre];
    $("genreHint").textContent=g.label+" · preset "+g.minBpm+"–"+g.maxBpm+" BPM, editable. No define el género.";
  }
  $("sourceGenre").addEventListener("change",()=>{
    if(busy)return;
    syncContext({...context,genre:$("sourceGenre").value});clearLocalPlan();
    const g=SessionCoach.GENRES[context.genre];$("minBpm").value=g.minBpm;$("maxBpm").value=g.maxBpm;
    if(report){report.coachContext={...context};renderMentor();if(selected)renderInspector(selected);renderMap();renderMinutes();}
  });
  for(const id of ["mentorGenre","mentorSlot","mentorGoal"])$(id).addEventListener("change",()=>{
    if(!report||busy)return;
    syncContext({genre:$("mentorGenre").value,slot:$("mentorSlot").value,goal:$("mentorGoal").value});
    report.coachContext={...context};clearLocalPlan();$("phraseBars").value=String(SessionCoach.GENRES[context.genre].bars);
    renderMentor();if(selected)renderInspector(selected);renderMap();renderMinutes();if(previous)runRetake();
  });
  $("sourceEdit").addEventListener("click",()=>sourceExpanded($("sourceExpanded").hidden));
  $("moreMetrics").addEventListener("click",()=>{
    const collapsed=$("coachMetrics").classList.toggle("metrics-collapsed");
    $("moreMetrics").setAttribute("aria-expanded",String(!collapsed));
    $("moreMetrics").textContent=collapsed?"Más métricas ＋":"Menos métricas −";
  });
  $("sessionFile").addEventListener("change",()=>{
    if(trackMap.length&&!window.confirm("Cambiar de grabación vacía el mapa actual. ¿Continuar? Guarda el mapa privado antes si lo necesitas.")){
      $("sessionFile").value="";return;
    }
    choose($("sessionFile").files[0]);
  });
  media.addEventListener("loadedmetadata",enable);
  media.volume=.8;
  media.addEventListener("play",updateTransport);media.addEventListener("pause",updateTransport);media.addEventListener("ended",()=>{previewEnd=null;if(loop&&validRange()){media.currentTime=loopIn;playSafe();}updateTransport();});
  media.addEventListener("timeupdate",()=>{
    if(!report)return;
    if(previewEnd!==null&&media.currentTime>=previewEnd){previewEnd=null;media.pause();seek(media.currentTime,{fromMedia:true});return;}
    if(loop&&validRange()&&media.currentTime>=loopOut){media.currentTime=loopIn;return;}
    seek(media.currentTime,{fromMedia:true});
  });
  function togglePlayback(){if(!playable())return;if(media.paused)playSafe();else{previewEnd=null;media.pause();}}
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
  $("loopRegion").addEventListener("click",()=>{if(!playable()||!validRange())return;loop=!loop;if(loop)seek(loopIn);updateTransport();});
  $("setLoopIn").addEventListener("click",()=>{if(report)setRange(Math.round(cursor*10)/10,loopOut);});
  $("setLoopOut").addEventListener("click",()=>{if(report)setRange(loopIn,Math.min(duration(),Math.round(cursor*10)/10));});
  $("clearLoop").addEventListener("click",()=>setRange(null,null));
  const drop=$("dropzone");
  for(const name of ["dragenter","dragover"])drop.addEventListener(name,e=>{e.preventDefault();if(!busy)drop.classList.add("dragover");});
  for(const name of ["dragleave","drop"])drop.addEventListener(name,e=>{e.preventDefault();drop.classList.remove("dragover");});
  drop.addEventListener("drop",e=>{if(busy)return;const f=e.dataTransfer?.files?.[0];if(f){if(trackMap.length&&!window.confirm("Cambiar de grabación vacía el mapa actual. ¿Continuar?"))return;$("sessionFile").value="";choose(f);}});
  for(const id of ["waveCanvas","energyChart"])$(id).addEventListener("click",e=>{
    if(!report)return;const canvas=$(id),rect=canvas.getBoundingClientRect(),g=chartGeometry(canvas),fraction=clamp(((e.clientX-rect.left)/rect.width*g.width-g.left)/g.span,0,1);
    seek(viewStart+fraction*duration()/zoom);
  });
  const chartModes={energy:{label:"Energía RMS",other:"Graves",aria:"Evolución RMS y proporción de graves"},tempo:{label:"Tempo estimado (BPM)",other:"Regularidad del pulso",aria:"Evolución del BPM estimado y regularidad del pulso"},levels:{label:"RMS",other:"Pico de muestra",aria:"Evolución de RMS y pico de muestra tras remuestreo"}};
  function setChartMode(mode){
    chartMode=mode;const c=chartModes[mode];$("legendPrimary").textContent=c.label;$("legendSecondary").textContent=c.other;
    $("energyChart").setAttribute("aria-label",c.aria+"; tabla de datos disponible.");
    for(const [id,value] of [["chartEnergy","energy"],["chartTempo","tempo"],["chartLevels","levels"]])$(id).setAttribute("aria-pressed",String(mode===value));
    scheduleDraw();
  }
  $("chartEnergy").addEventListener("click",()=>setChartMode("energy"));$("chartTempo").addEventListener("click",()=>setChartMode("tempo"));$("chartLevels").addEventListener("click",()=>setChartMode("levels"));
  $("findingFilter").addEventListener("change",()=>{findingPage=0;renderFindings();});
  $("reviewFilter").addEventListener("change",()=>{findingPage=0;renderFindings();});
  $("prevFindingPage").addEventListener("click",()=>{findingPage=Math.max(0,findingPage-1);renderFindings();});
  $("nextFindingPage").addEventListener("click",()=>{findingPage++;renderFindings();});
  $("reviewFinding").addEventListener("click",()=>{
    if(!selected||!report)return;
    const i=report.findings.indexOf(selected);
    if(i<0)return;if(reviewed.has(i))reviewed.delete(i);else reviewed.add(i);
    renderFindings();updateReview();renderMentor();renderMinutes();
  });
  $("listenFinding").addEventListener("click",()=>{if(!selected||!playable())return;seek(selected.startSec);playSafe();});
  $("markFinding").addEventListener("click",()=>{if(!selected)return;$("markSecond").value=selected.startSec;$("markNote").value=SessionCoach.findingAdvice(selected,context).exercise.slice(0,400);$("markNote").focus();});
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
          await guard(id,request({type:"init",settings:opts}),15000,"El motor de análisis no responde.");
        }catch(e){if(worker)worker.terminate();worker=null;request=null;alive(id);}
      }
      const core=worker?null:new SessionCoach.Analyzer(opts);
      const l=buffer.getChannelData(0),r=buffer.numberOfChannels>1?buffer.getChannelData(1):null;
      for(let pos=0;pos<l.length;pos+=160000){
        alive(id);
        const a=l.slice(pos,pos+160000),b=r?r.slice(pos,pos+160000):null;
        if(worker)await guard(id,request({type:"chunk",left:a,right:b},b?[a.buffer,b.buffer]:[a.buffer]),30000,"El motor de análisis no responde.");
        else core.push(a,b||a);
        progress.value=Math.round(100*Math.min(l.length,pos+160000)/l.length);await tick();
      }
      alive(id);return worker?(await guard(id,request({type:"finish"}),30000,"El motor de análisis no responde.")).report:core.finish();
    }finally{if(worker)worker.terminate();}
  }
  $("analyzeSession").addEventListener("click",async()=>{
    if(!file||busy)return;
    const id=start();let audioContext=null;
    try{
      const opts=options();if(file.size>MAX_BYTES)throw Error("Archivo superior a 220 MiB. Usa el CLI para sesiones largas.");
      const duration=await guard(id,meta(),13000,"No se pudo leer la duración. Usa el CLI local.");alive(id);
      if(!Number.isFinite(duration)||duration<10||duration>MAX_SECONDS)throw Error("Se requieren 10 s–45 min. Usa el CLI local para sesiones largas.");
      // Decoding does not require opening an audio output device. OfflineAudioContext
      // avoids suspended device contexts in headless/Firefox environments.
      const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
      const C=window.AudioContext||window.webkitAudioContext;
      if(!$("pcmWavMode").checked){if(!Offline&&!C)throw Error("Web Audio no disponible.");audioContext=Offline?new Offline(1,1,SessionCoach.RATE):new C({sampleRate:SessionCoach.RATE});}
      msg("Decodificando localmente…");
      const bytes=await guard(id,file.arrayBuffer(),60000,"No se pudo leer el archivo a tiempo. Prueba el CLI local.");alive(id);
      const timeout=file.size<=20*1024*1024?30000:120000;
      let b,analysisMode="browser";
      if($("pcmWavMode").checked){
        b=SessionCoach.decodePcm16kWav(bytes);
        if(!b)throw Error("Modo PCM: se requiere WAV PCM 16-bit, 16 kHz, mono/estéreo. Usa la decodificación normal o el CLI.");
        analysisMode="pcm16k-wav";
      }else b=await guard(id,audioContext.decodeAudioData(bytes),timeout,"El decodificador del navegador no responde. Usa Sesiones largas / CLI para generar el JSON, selecciona el mismo audio e importa el informe.");
      alive(id);
      if(b.sampleRate!==SessionCoach.RATE||b.duration>MAX_SECONDS||b.numberOfChannels>2)throw Error("Audio fuera de límites (16 kHz, mono/estéreo, 45 min). Usa el CLI.");
      msg("Midiendo el pulso y la energía…");
      const result=await processAudio(b,opts,id);alive(id);
      result.sourceMode="recording";result.analysisMode=analysisMode;result.coachContext={...context};activeReportMode="MEDICIÓN LOCAL";render(result,[],{preserveMap:true});end(id,"Análisis finalizado. Escucha los intervalos y guarda tu informe si quieres.");
    }catch(e){end(id,"No se pudo completar: "+e.message);}finally{if(audioContext&&typeof audioContext.close==="function")audioContext.close().catch(()=>{});}
  });
  $("demoSession").addEventListener("click",async()=>{
    if(busy)return;if(trackMap.length&&!window.confirm("La demo vacía el mapa actual. ¿Continuar?"))return;choose(null);$("sessionFile").value="";
    const id=start();try{
      const opts=options(),core=new SessionCoach.Analyzer(opts),pcm=new Float32Array(SessionCoach.RATE*80);
      // Original synthetic tone bursts; no copyrighted music, no audio file.
      const bpm=(opts.minBpm+opts.maxBpm)/2;
      for(let sec=0;sec<80;sec++){
        alive(id);const a=new Float32Array(SessionCoach.RATE);
        for(let i=0;i<a.length;i++){const t=sec+i/a.length,p=(t*bpm/60)%1;const gain=sec<40?.5:.23;a[i]=gain*Math.exp(-p*16)*Math.sin(2*Math.PI*62*t);}
        core.push(a);pcm.set(a,sec*SessionCoach.RATE);
        progress.value=100*(sec+1)/80;await tick();
      }
      alive(id);const result=core.finish();result.sourceMode="synthetic";result.analysisMode="browser";result.coachContext={...context};url=URL.createObjectURL(syntheticWav(pcm));media.src=url;demo=true;activeReportMode="DEMO SINTÉTICA";render(result,[]);end(id,"Demo sintética: los datos son de tonos generados, no de una sesión NEBØA.");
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
    if(r.analysisRevision!==undefined&&r.analysisRevision!==SessionCoach.ANALYSIS_REVISION)throw Error("Revisión del análisis no compatible.");
    if(r.analysisMode!==undefined&&!["browser","ffmpeg","pcm16k-wav"].includes(r.analysisMode))throw Error("Motor de análisis no válido.");
    if(r.waveformBinSec!==undefined&&(!r.waveform||!number(r.waveformBinSec,.1,86400)||Math.abs(r.waveform.length-Math.ceil((r.durationSec-1e-6)/r.waveformBinSec))>0))throw Error("Resolución de forma de onda no válida.");
    if(r.reviewed!==undefined&&(!Array.isArray(r.reviewed)||r.reviewed.length>r.findings.length||new Set(r.reviewed).size!==r.reviewed.length||r.reviewed.some(i=>!Number.isInteger(i)||i<0||i>=r.findings.length)))throw Error("Revisiones no válidas.");
    if(r.minuteReviewed!==undefined&&(!Array.isArray(r.minuteReviewed)||r.minuteReviewed.length>Math.ceil(r.durationSec/60)||new Set(r.minuteReviewed).size!==r.minuteReviewed.length||r.minuteReviewed.some(i=>!Number.isInteger(i)||i<0||i>=Math.ceil(r.durationSec/60))))throw Error("Minutos revisados no válidos.");
    const coachContext=SessionCoach.coachContext(r.coachContext===undefined?{}:r.coachContext);
    if(r.coachRevision!==undefined&&r.coachRevision!==SessionCoach.COACH_REVISION)throw Error("Revisión del mentor no compatible.");
    // Retain only the documented schema, not arbitrary fields supplied in imported JSON.
    const pick=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
    return {schema:SessionCoach.SCHEMA,analysisRateHz:SessionCoach.RATE,windowSec:20,
      settings:SessionCoach.settings(r.settings),durationSec:r.durationSec,
      summary:pick(s,["rmsDbfs","samplePeakDbfs","nearFullScalePct","stereoBalanceDb","energySpreadDb","bpm","pulseRegularity","tempoCoveragePct"]),
      timeline:r.timeline.map(w=>pick(w,["startSec","endSec","rmsDbfs","samplePeakDbfs","nearFullScalePct","lowBandRatio","bpm","regularity"])),
      findings:r.findings.map(f=>pick(f,["startSec","endSec","kind","detail","exercise"])),
      exercises:r.exercises.slice(),limitations:r.limitations.slice(),...(r.waveform?{waveform:r.waveform.slice()}:{}),...(r.waveformBinSec?{waveformBinSec:r.waveformBinSec}:{}),...(r.analysisMode?{analysisMode:r.analysisMode}:{}),...(r.analysisRevision?{analysisRevision:r.analysisRevision}:{}),coachContext,...(r.originalLoudness!==undefined?{originalLoudness:SessionCoach.validateLoudness(r.originalLoudness)}:{}),...(r.structure!==undefined?{structure:SessionCoach.validateStructure(r.structure,r.durationSec)}:{}),...(r.coachRevision?{coachRevision:r.coachRevision}:{}),reviewed:(r.reviewed||[]).slice(),minuteReviewed:(r.minuteReviewed||[]).slice(),...(r.sourceMode?{sourceMode:r.sourceMode}:{}),marks:(r.marks||[]).map(m=>pick(m,["second","note"]))};
  }
  async function readReport(f){if(!f||f.size>16*1024*1024)throw Error("JSON ausente o demasiado grande.");return validate(JSON.parse(await f.text()));}
  $("reportFile").addEventListener("change",async()=>{try{const r=await readReport($("reportFile").files[0]);if(trackMap.length&&!window.confirm("Importar un informe vacía el mapa actual. ¿Continuar? Guarda el mapa privado si lo necesitas."))return;media.pause();let linked=false;if(file&&r.sourceMode!=="synthetic"){try{const d=await meta();linked=Math.abs(d-r.durationSec)<=2;}catch(e){}}if(!linked){choose(null);$("sessionFile").value="";}activeReportMode=r.sourceMode==="synthetic"?"DEMO IMPORTADA":"INFORME IMPORTADO";demo=r.sourceMode==="synthetic";render(r,r.marks||[]);msg(linked?"Informe importado con audio de duración compatible. Comprueba que sea exactamente la misma grabación.":"Informe importado sin audio. Para escuchar, selecciona primero la grabación y vuelve a importar su JSON.");}catch(e){msg(e.message);}finally{$("reportFile").value="";}});
  function renderInspector(f){
    const box=$("findingInspector"),advice=SessionCoach.findingAdvice(f,context);
    box.replaceChildren(el("div",time(f.startSec)+" — "+time(f.endSec),"inspector-time"),el("h3",Object.hasOwn(types,f.kind)?types[f.kind]:f.kind),el("p",f.detail),el("h3",advice.title),el("p",advice.exercise),el("p","Comprueba: "+advice.check));
    const declared=SessionCoach.mapCandidates(trackMap,f.startSec,f.endSec);
    if(declared.length)box.append(el("p","Entradas declaradas en este intervalo: "+declared.slice(0,3).map(e=>time(e.second)+" · "+e.title).join(" / ")+(declared.length>3?" …":"")+". No confirma la identidad de audio.","map-context-note"));
  }
  function selectFinding(f,scroll=false){
    selected=f;setRange(f.startSec,f.endSec);seek(f.startSec);renderInspector(f);
    $("markFinding").disabled=false;updateReview();for(const b of $("coachFindings").querySelectorAll(".coach-finding")){const active=Number(b.dataset.finding)===report.findings.indexOf(f);b.classList.toggle("active",active);b.setAttribute("aria-pressed",String(active));}scheduleDraw();
    if(scroll)$("inspectorTitle").scrollIntoView({block:"nearest"});
  }
  function updateReview(){
    const total=report?.findings.length||0;
    $("reviewProgress").max=Math.max(1,total);$("reviewProgress").value=reviewed.size;
    $("reviewProgressText").textContent=reviewed.size+" / "+total+" revisados";
    const i=report?.findings.indexOf(selected)??-1,done=reviewed.has(i);
    $("reviewFinding").disabled=i<0;$("reviewFinding").setAttribute("aria-pressed",String(done));$("reviewFinding").textContent=done?"Revisado ✓ · Desmarcar":"Marcar como revisado ✓";
  }
  function renderFindings(){
    if(!report)return;
    const category=$("findingFilter").value,state=$("reviewFilter").value,all=report.findings.map((f,i)=>({f,i})).filter(({f,i})=>(category==="all"||f.kind===category)&&(state==="all"||(state==="reviewed"?reviewed.has(i):!reviewed.has(i)))),box=$("coachFindings");
    const pageSize=60,pages=Math.max(1,Math.ceil(all.length/pageSize));findingPage=clamp(findingPage,0,pages-1);
    $("findingCount").textContent=all.length;box.replaceChildren();
    $("reviewPagination").hidden=pages===1;$("findingPageLabel").textContent=(findingPage+1)+" / "+pages;$("prevFindingPage").disabled=findingPage===0;$("nextFindingPage").disabled=findingPage===pages-1;
    if(!all.length)box.append(el("p",category==="all"?"No hay avisos según los umbrales configurados. Escucha y marca tus propias transiciones.":"No hay avisos de esta categoría.","compare-empty"));
    for(const {f,i} of all.slice(findingPage*pageSize,(findingPage+1)*pageSize)){
      const b=el("button",undefined,"coach-finding"+(f===selected?" active":""));b.type="button";b.dataset.finding=String(i);b.setAttribute("aria-pressed",String(f===selected));
      const main=el("span",undefined,"finding-main");main.append(el("span",(reviewed.has(i)?"✓ REVISADO · ":"")+(Object.hasOwn(types,f.kind)?types[f.kind]:f.kind),"finding-category"),el("span",f.detail,"finding-copy"));
      b.append(el("span",time(f.startSec)+"–"+time(f.endSec),"finding-time"),main,el("span","›","finding-arrow"));
      b.addEventListener("click",()=>selectFinding(f,true));box.append(b);
    }
    box.scrollTop=0;
  }

  function clearLocalPlan(){
    $("localPlanTasks").replaceChildren();$("localPlanStatus").textContent="Sin plan local. El mentor de reglas funciona sin IA.";
  }
  $("localPlanFile").addEventListener("change",async()=>{
    const f=$("localPlanFile").files[0],sourceReport=report,sourceContext=JSON.stringify(context);
    try{
      if(!report||busy||!f)return;
      if(f.size>131072)throw Error("Plan superior a 128 KiB.");
      const plan=JSON.parse(await f.text());
      if(!plan||plan.schema!=="neboa-local-mentor/1"||typeof plan.model!=="string"||plan.model.length>100||!/^[a-zA-Z0-9][a-zA-Z0-9_.\/-]*:[a-zA-Z0-9_.-]+$/.test(plan.model)||/cloud|https?:|@/i.test(plan.model)||!(/^(?:sha256:)?[0-9a-f]{64}$/i.test(plan.modelDigest||""))||!Array.isArray(plan.ids))throw Error("Plan local no válido.");
      const pack=SessionCoach.localOptionsFor({...report,coachContext:{...context}});
      if(!globalThis.crypto?.subtle)throw Error("La verificación del plan requiere HTTPS o un origen local seguro.");
      const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(pack)));
      const key=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
      if(sourceReport!==report||sourceContext!==JSON.stringify(context)||busy)return;
      if(plan.evidenceKey!==key||plan.ids.length!==Math.min(3,pack.options.length)||new Set(plan.ids).size!==plan.ids.length||plan.ids.some(id=>!pack.options.some(t=>t.id===id)))throw Error("El plan no corresponde a las opciones de este informe y contexto.");
      const box=$("localPlanTasks");box.replaceChildren();
      $("localPlanStatus").textContent="Prioridad importada · modelo declarado: "+plan.model+". No se verifica ejecución del modelo; el contenido se reconstruye desde el informe actual.";
      for(const id of plan.ids){
        const t=pack.options.find(x=>x.id===id),card=el("article",undefined,"mentor-task");
        card.append(el("h3",t.title),el("p","Minuto "+t.minute+" · "+time(t.startSec)+"–"+time(t.endSec)),el("p",t.exercise),el("p","Comprueba: "+t.check));
        const go=el("button","Ir al intervalo →","button secondary compact");go.type="button";go.addEventListener("click",()=>{if(report&&!busy)prepareMinuteRange(t.startSec,t.endSec);});card.append(go);box.append(card);
      }
    }catch(e){clearLocalPlan();$("localPlanStatus").textContent=e.message;}finally{$("localPlanFile").value="";}
  });
  function renderMentor(){
    if(!report)return;
    const plan=SessionCoach.buildCoachPlan(report,context,[...reviewed]),c=plan.context,box=$("mentorTasks");
    const count=plan.tasks.filter(t=>t.type==="measured").length;
    $("mentorContext").textContent=SessionCoach.GENRES[c.genre].label+" · "+SessionCoach.SLOTS[c.slot]+" · "+count+" candidatos destacados de "+plan.remaining+" pendientes. "+(activeReportMode.includes("IMPORT")?"Informe importado: datos no verificados contra el audio. ":"")+(report.sourceMode==="synthetic"?"Demo generada; no evalúa una actuación. ":"")+"Cambiar el contexto no modifica las mediciones ni el rango BPM utilizado.";
    box.replaceChildren();
    for(const t of plan.tasks){
      const card=el("article",undefined,"mentor-task"+(t.type==="manual"?" manual":""));
      card.append(el("div",t.type==="measured"?"REVISAR · "+time(t.startSec)+"–"+time(t.endSec):"PRÁCTICA MANUAL · NO DETECTADA","eyebrow"),el("h3",t.title));
      if(t.type==="measured"){
        card.append(el("p",t.evidence,"coach-evidence"));
        const declared=SessionCoach.mapCandidates(trackMap,t.startSec,t.endSec);
        if(declared.length)card.append(el("p","Entrada declarada: "+declared.slice(0,2).map(e=>time(e.second)+" · "+e.title).join(" / ")+(declared.length>2?" …":"")+". Verifica de oído.","map-context-note"));
      }
      card.append(el("p",t.exercise),el("p",t.context));
      const check=el("p",undefined,"coach-check");check.append(el("b","Cómo comprobarlo: "),document.createTextNode(t.check));card.append(check);
      const actions=el("div",undefined,"mentor-task-actions");
      if(t.type==="measured"){
        const jump=el("button","Ir al intervalo →","button compact primary");jump.type="button";jump.addEventListener("click",()=>{selectFinding(report.findings[t.findingIndex]);$("timelineTitle").scrollIntoView({block:"start"});});actions.append(jump);
      }
      const note=el("button","Preparar nota ＋","button compact secondary");note.type="button";note.addEventListener("click",()=>{$("markSecond").value=Math.round((t.startSec??cursor)*10)/10;$("markNote").value=(t.title+": "+t.exercise).slice(0,400);$("markNote").focus();});actions.append(note);card.append(actions);box.append(card);
    }
    $("coachExercises").replaceChildren(...plan.tasks.map(t=>el("li",t.title+": "+t.exercise)));
  }
  $("exportCoachBrief").addEventListener("click",()=>{
    if(!report||busy)return;
    const b=new Blob([SessionCoach.coachBrief(report,context,[...reviewed])],{type:"text/plain;charset=utf-8"}),u=URL.createObjectURL(b),a=el("a");a.href=u;a.download="neboa-coaching-brief.txt";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
  });
  $("phraseSuggest").addEventListener("click",()=>{
    if(!report||busy)return;
    const x=report.structure?.phases.find(p=>cursor>=p.startSec&&cursor<p.endSec);
    if(!x){$("phraseStatus").textContent="Sin fase candidata en esta ventana. Marca el primer tiempo de oído.";return;}
    const period=60/x.bpm,offset=x.startSec+x.offsetSec;
    const nearest=offset+Math.max(0,Math.round((cursor-offset)/period))*period;
    if(nearest>=x.endSec){$("phraseStatus").textContent="Sin pulso candidato dentro de la ventana.";return;}
    $("phraseStart").value=nearest.toFixed(3);$("phraseBpm").value=x.bpm;
    $("phraseStatus").textContent="Pulso candidato (concentración "+x.concentration+"); NO es el primer tiempo del compás. Confirma y ajusta antes de crear A/B.";
  });
  $("phraseUseCursor").addEventListener("click",()=>{
    if(!report)return;
    $("phraseStart").value=Math.round(cursor*10)/10;
    const w=report.timeline.find(v=>cursor>=v.startSec&&cursor<v.endSec);
    $("phraseBpm").value=w?.bpm??"";
    $("phraseStatus").textContent=w?.bpm!=null?"BPM estimado de la ventana. Confirma el tempo y el inicio de frase por oído.":"No hay BPM estimado en esta ventana. Introduce uno verificado.";
  });
  $("phraseApply").addEventListener("click",()=>{
    if(!report)return;
    try{
      if(!$("phraseStart").value.trim()||!$("phraseBpm").value.trim())throw Error("Indica el inicio y un BPM válido.");
      const r=SessionCoach.phraseRange(Number($("phraseStart").value),Number($("phraseBpm").value),Number($("phraseBars").value),duration());
      setRange(r.startSec,r.endSec);seek(r.startSec);$("phraseStatus").textContent=r.bars+" compases a "+r.bpm+" BPM ≈ "+r.seconds.toFixed(2)+" s. Inicio manual; Loop no está cuantizado.";
    }catch(e){$("phraseStatus").textContent=e.message;}
  });

  const mapMsg=t=>{$("mapStatus").textContent=t;};
  const mapLabel=e=>e.artist?e.artist+" — "+e.title:e.title;
  function resetMapForm(){
    mapEditing=-1;
    for(const id of ["mapTitle","mapArtist","mapBpm","mapKey"])$(id).value="";
    $("mapTime").value="";$("mapAdd").textContent="Añadir entrada ＋";$("mapCancelEdit").hidden=true;
  }
  function updateMapCursor(){
    const box=$("mapCursorContext");
    box.hidden=!trackMap.length;$("mapLegend").hidden=!trackMap.length;
    if(!trackMap.length){box.textContent="";return;}
    let current=null;for(const e of trackMap){if(e.second>cursor)break;current=e;}
    const text=current?"Última entrada declarada: "+time(current.second)+" · "+mapLabel(current)+" (no identifica el audio).":"Antes de la primera entrada declarada.";
    if(box.textContent!==text)box.textContent=text;
  }
  function downloadLocal(data,name,mime){
    const u=URL.createObjectURL(new Blob([data],{type:mime})),a=el("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
  }

  function minuteRange(m){return SessionCoach.minuteTime(m.startSec)+"–"+SessionCoach.minuteTime(m.endSec);}
  const minuteLabel=(m)=>"Minuto "+(m.index+1);
  function minuteFiltered(){
    const filter=$("minuteFilter").value;
    return minutes.filter(m=>filter==="all"||(filter==="candidates"&&m.findings.length)||(filter==="pending"&&!minuteDone.has(m.index))||(filter==="done"&&minuteDone.has(m.index)));
  }
  function renderMinuteList(){
    const list=minuteFiltered(),size=15,pages=Math.max(1,Math.ceil(list.length/size));
    minutePage=clamp(minutePage,0,pages-1);
    const box=$("minuteList");box.replaceChildren();
    for(const m of list.slice(minutePage*size,(minutePage+1)*size)){
      const row=el("button",undefined,"minute-row"+(m.findings.length?" has-candidate":""));row.type="button";row.dataset.minute=String(m.index);row.setAttribute("aria-pressed",String(m.index===minuteSelected));
      row.append(el("strong",String(m.index+1).padStart(2,"0")),el("span",minuteRange(m)+(m.partial?" · parcial":"")),el("small",minuteDone.has(m.index)?"✓":m.findings.length?m.findings.length+" avisos":"Escucha"));
      row.addEventListener("click",()=>selectMinute(m.index));box.append(row);
    }
    if(!list.length)box.append(el("p","No hay minutos con este filtro.","compare-empty"));
    $("minutePagination").hidden=pages===1;$("minutePageLabel").textContent=(minutePage+1)+" / "+pages;$("minutePrev").disabled=minutePage===0;$("minuteNext").disabled=minutePage>=pages-1;
    $("minuteCount").textContent=minutes.length;$("minuteCandidateCount").textContent=minutes.filter(m=>m.findings.length).length;$("minuteDoneCount").textContent=minuteDone.size;
    $("minuteProgress").max=Math.max(1,minutes.length);$("minuteProgress").value=minuteDone.size;
    $("minuteContextLabel").textContent=SessionCoach.GENRES[context.genre].label+" · "+SessionCoach.SLOTS[context.slot];
  }
  function selectMinute(index,{navigate=true}={}){
    const m=minutes[index];if(!m||busy)return;
    minuteSelected=index;$("minuteJump").value=index+1;
    if(navigate){if(previewEnd!==null)media.pause();seek(m.startSec);}
    for(const row of $("minuteList").querySelectorAll(".minute-row"))row.setAttribute("aria-pressed",String(Number(row.dataset.minute)===index));
    renderMinuteDetail();
  }
  function minuteAction(text,handler,cls="button secondary compact"){
    const b=el("button",text,cls);b.type="button";b.addEventListener("click",()=>{if(report&&!busy)handler();});return b;
  }
  function prepareMinuteRange(a,b){
    media.pause();setRange(a,b);seek(a);$("timelineTitle").scrollIntoView({block:"start"});
  }
  function renderMinuteDetail(){
    const box=$("minuteDetail"),m=minutes[minuteSelected];box.replaceChildren();if(!report||!m)return;
    const h=el("div",undefined,"eyebrow");
    h.textContent=minuteDone.has(m.index)?"REVISADO · "+minuteLabel(m).toUpperCase():"PRACTICE / "+minuteLabel(m).toUpperCase();
    box.append(h,el("h3",minuteRange(m)+(m.partial?" · tramo parcial":"")));
    const info=m.findings.length?m.findings.length+" avisos del método; "+m.pending+" pendientes. Un aviso puede abarcar dos minutos.":"Sin avisos del método en este minuto. No implica una mezcla perfecta.";
    box.append(el("p",info+" "+m.tempoWindows+"/"+m.windows.length+" ventanas con estimación BPM. "+(m.partial?"Último minuto incompleto. ":"")+(m.activeWindows?"":"No hay ventanas activas de al menos 10 s; escucha antes de interpretar.")+(report.sourceMode==="synthetic"?" Demo sintética.":"")+(activeReportMode.includes("IMPORT")?" Informe importado; no verificado contra audio.":"")));
    const metrics=el("div",undefined,"minute-metrics"),pairs=[["RMS / RANGO",m.metrics.rms," dBFS"],["GRAVES / RANGO",m.metrics.bass,"%"],["BPM / RANGO",m.metrics.bpm," BPM"],["PULSO / RANGO",m.metrics.pulse,""],["PICO / RANGO",m.metrics.peak," dBFS"],["CERCA ESCALA / RANGO",m.metrics.near,"%"]];
    for(const [name,v,u] of pairs){const a=el("div");a.append(el("small",name),el("b",SessionCoach.rangeLabel(v,u)));metrics.append(a);}box.append(metrics);
    const declared=SessionCoach.mapCandidates(trackMap,m.startSec,m.endSec);
    if(declared.length)box.append(el("p","Entradas declaradas (no identificación de audio): "+declared.slice(0,5).map(e=>time(e.second)+" · "+mapLabel(e)).join(" / ")+(declared.length>5?" …":""),"map-context-note"));
    const actions=el("div",undefined,"minute-actions"),listen=minuteAction("Escuchar minuto ▷",()=>{
      if(!playable())return;media.pause();setRange(m.startSec,m.endSec);seek(m.startSec);previewEnd=m.endSec;playSafe();$("timelineTitle").scrollIntoView({block:"start"});
    },"button primary compact minute-listen");
    listen.disabled=!playable()||busy;
    const ab=minuteAction("Preparar A/B",()=>prepareMinuteRange(m.startSec,m.endSec));ab.disabled=m.endSec-m.startSec<1;
    const toggle=minuteAction(minuteDone.has(m.index)?"Revisado ✓ · Desmarcar":"Marcar minuto revisado ✓",()=>{
      if(minuteDone.has(m.index))minuteDone.delete(m.index);else minuteDone.add(m.index);
      renderMinuteList();renderMinuteDetail();
    });toggle.setAttribute("aria-pressed",String(minuteDone.has(m.index)));
    actions.append(listen,ab,toggle);box.append(actions);
    actions.append(minuteAction("Comparar otra toma →",()=>{
      $("retakeAfter").value=m.index+1;
      if(previous){runRetake();$("retakeTitle").scrollIntoView({block:"start"});}else{$("compareSection").scrollIntoView({block:"start"});$("previousReport").focus();}
    }));
    const structure=report.structure;
    if(structure){
      const changes=structure.changes.filter(x=>x.second>=m.startSec&&x.second<m.endSec);
      const block=el("div",undefined,"structure-review");
      block.append(el("h4","Cambios de señal · análisis fino"),el("p",changes.length?changes.length+" candidato(s) en este minuto. Comparamos 4 s antes y después en una rejilla de 2 s; no son transiciones identificadas.":"No hay candidatos de cambio fino en este minuto. Una mezcla gradual puede no aparecer."));
      for(const x of changes){
        const delta=(x.rmsAfter-x.rmsBefore).toFixed(2),bass=x.bassBefore===null||x.bassAfter===null?"sin comparación":(x.bassAfter-x.bassBefore).toFixed(1)+" pp";
        const row=el("div",undefined,"structure-row");row.append(el("strong",time(x.second)+" · RMS "+delta+" dB · graves "+bass),el("p","Escucha los dos lados. "+(context.genre==="tech-house"?"Comprueba continuidad del bassline, el pocket y los hooks.":"Comprueba relevo de kick/rumble, densidad y tensión.")+" Puede ser un cambio de arreglo, intro, silencio o cierre intencionado."));
        row.append(minuteAction("Preparar A/B →",()=>prepareMinuteRange(x.startSec,x.endSec)));block.append(row);
      }
      const phases=structure.phases.filter(x=>x.startSec>=m.startSec&&x.startSec<m.endSec);
      block.append(el("p",phases.length?phases.length+" ventanas con fase de pulso candidata. No se identifica el primer tiempo del compás. Usa Proponer pulso en Phrase Lab y confirma de oído.":"Sin fase de pulso suficientemente coherente para proponer una rejilla."));
      box.append(block);
    }else box.append(el("p","Informe anterior sin análisis fino. Analiza de nuevo para obtener candidatos de cambio y pulso.","panel-note"));
    const details=el("details"),sum=el("summary","Ver ventanas originales y evidencia");
    details.append(sum);for(const w of m.windows)details.append(el("p",SessionCoach.windowEvidence(w)));box.append(details);
    for(const a of m.advice){
      const card=el("article",undefined,"minute-tip "+a.type),tag=a.type==="measured"?"AVISO DEL INFORME · "+(a.reviewedCount===a.count?"REVISADO":a.count+" candidato(s)"):a.type==="coverage"?"COBERTURA · NO ES UN ERROR":"ESCUCHA MANUAL · NO DETECTADA";
      card.append(el("div",tag+" · "+time(a.startSec)+"–"+time(a.endSec),"eyebrow"),el("h4",a.title));
      for(const line of a.evidence)card.append(el("p",line,"minute-evidence"));
      if(a.observation)card.append(el("p",a.observation));
      card.append(el("p",a.exercise),el("p",a.context));const check=el("p",undefined,"minute-check");check.append(el("b","Cómo comprobarlo: "),document.createTextNode(a.check));card.append(check);
      const buttons=el("div",undefined,"minute-actions"),range=minuteAction("Ir al intervalo →",()=>prepareMinuteRange(a.startSec,a.endSec));range.disabled=a.endSec-a.startSec<1;buttons.append(range);
      buttons.append(minuteAction("Preparar nota ＋",()=>{$("markSecond").value=Math.round(a.startSec*10)/10;$("markNote").value=(a.title+": "+a.exercise).slice(0,400);$("markNote").focus();}));
      card.append(buttons);box.append(card);
    }
    box.append(el("p","No es una evaluación artística ni detección automática de fraseo, efectos, pistas o fase entre decks. Los rangos corresponden a ventanas originales (20 s o cola final), no a una medición nueva de 60 s."));
  }
  function renderMinutes(){
    if(!report)return;
    minutes=SessionCoach.minuteReviews(report,context,[...reviewed]);
    minuteSelected=clamp(minuteSelected,0,minutes.length-1);$("minuteJump").max=minutes.length;$("minuteJump").value=minuteSelected+1;
    renderMinuteList();renderMinuteDetail();
  }
  function goToMinute(index){
    if(!Number.isInteger(index)||!minutes[index])return;
    $("minuteFilter").value="all";minutePage=Math.floor(index/15);renderMinuteList();selectMinute(index);
  }
  $("minuteFilter").addEventListener("change",()=>{
    minutePage=0;const filtered=minuteFiltered();
    if(filtered.length&&!filtered.some(m=>m.index===minuteSelected))minuteSelected=filtered[0].index;
    else if(filtered.length)minutePage=Math.floor(filtered.findIndex(m=>m.index===minuteSelected)/15);
    $("minuteJump").value=minuteSelected+1;renderMinuteList();renderMinuteDetail();
  });
  $("minutePrev").addEventListener("click",()=>{minutePage--;renderMinuteList();});
  $("minuteNext").addEventListener("click",()=>{minutePage++;renderMinuteList();});
  $("minuteGo").addEventListener("click",()=>{const v=Number($("minuteJump").value);if(Number.isInteger(v)&&v>=1&&v<=minutes.length)goToMinute(v-1);else $("minuteJump").reportValidity();});
  $("minuteAtCursor").addEventListener("click",()=>{
    if(!report||busy)return;
    const i=clamp(Math.floor(cursor/60),0,minutes.length-1);
    $("minuteFilter").value="all";minutePage=Math.floor(i/15);renderMinuteList();selectMinute(i,{navigate:false});$("minuteTitle").scrollIntoView({block:"start"});
  });
  $("minuteExport").addEventListener("click",()=>{
    if(!report||busy)return;downloadLocal(SessionCoach.minuteReport(report,context,[...reviewed],[...minuteDone]),"neboa-minute-coach.txt","text/plain;charset=utf-8");
  });
  function renderMapInspector(){
    const box=$("mapInspector");box.replaceChildren(el("div","TRANSITION / CONTEXT","eyebrow"));
    if(mapSelected<0||!trackMap[mapSelected]){
      box.append(el("h3","Escucha contextual"),el("p","Añade al menos dos entradas y selecciona una mezcla para consultar las ventanas de audio antes y después, los metadatos declarados y un ejercicio específico."));
      return;
    }
    const e=trackMap[mapSelected];
    if(mapSelected===0){box.append(el("h3",mapLabel(e)),el("p","Primera entrada declarada · "+time(e.second)+". No hay pista anterior anotada."));return;}
    const t=SessionCoach.mapTransition(report,trackMap,mapSelected,context);
    box.append(el("h3",mapLabel(t.prev)+" → "+mapLabel(t.next)),el("p","Entrada marcada "+time(t.at)+" · contexto de escucha "+time(t.startSec)+"–"+time(t.endSec)+". No son límites de mezcla detectados."));
    const fmt=v=>v===null?"—":(v>0?"+":"")+v;
    box.append(el("p","Metadatos declarados · "+(t.prev.bpm??"—")+" → "+(t.next.bpm??"—")+" BPM de pista · Δ "+fmt(t.trackBpmDelta)+" BPM. "+(t.prev.key??"—")+" → "+(t.next.key??"—")+". "+t.keyAdvice));
    const win=(label,w)=>label+": "+(w?time(w.startSec)+"–"+time(w.endSec)+" · "+w.rmsDbfs+" dBFS · graves "+(w.lowBandRatio==null?"—":Math.round(w.lowBandRatio*100)+"%")+" · BPM "+(w.bpm??"—"):"sin ventana completa cercana");
    box.append(el("p",win("ANTES",t.before),"map-evidence"),el("p",win("DESPUÉS",t.after),"map-evidence"));
    box.append(el("p",t.delta?"Cambio medido en máster: RMS "+fmt(t.delta.rmsDb)+" dB · graves "+fmt(t.delta.bassPp)+" pp · BPM "+fmt(t.delta.bpm)+". No atribuye el cambio a una pista.":"No hay dos ventanas completas comparables próximas a esta entrada; escucha y evalúa por oído."));
    box.append(el("p",t.related.length+" avisos de escucha coinciden con este contexto. No confirma un error."),el("h3","Ejercicio para "+SessionCoach.GENRES[context.genre].label),el("p",t.technique),el("p",t.slotAdvice));
    const actions=el("div",undefined,"map-file-actions"),listen=el("button","Preparar A/B →","button primary compact"),note=el("button","Preparar nota ＋","button secondary compact");
    listen.type=note.type="button";listen.disabled=t.endSec-t.startSec<1;
    listen.addEventListener("click",()=>{setRange(t.startSec,t.endSec);seek(t.startSec);$("timelineTitle").scrollIntoView({block:"start"});});
    note.addEventListener("click",()=>{$("markSecond").value=Math.round(t.at*10)/10;$("markNote").value=("Mezcla en "+time(t.at)+": "+t.technique).slice(0,400);$("markNote").focus();});
    actions.append(listen,note);box.append(actions,el("p",t.limitations));
  }
  function renderMap(){
    if(!report)return;
    const box=$("mapList");box.replaceChildren();
    $("mapCount").textContent=trackMap.length+" entradas";
    $("mapExport").disabled=busy||!trackMap.length;
    $("mapDemo").hidden=report.sourceMode!=="synthetic"||trackMap.length>0;
    for(const [i,e] of trackMap.entries()){
      const row=el("div",undefined,"map-row"+(i===mapSelected?" active":""));
      const choose=el("button",undefined,"map-select");choose.type="button";choose.setAttribute("aria-pressed",String(i===mapSelected));
      choose.append(el("small",time(e.second)+(e.second%1?(e.second%1).toFixed(3).slice(1):"")+" · DECLARADA"),el("strong",mapLabel(e)),el("span",(e.bpm??"—")+" BPM · "+(e.key??"—")));
      choose.addEventListener("click",()=>{
        if(busy)return;mapSelected=i;seek(e.second);
        for(const [j,item] of Array.from(box.querySelectorAll(".map-row")).entries()){
          item.classList.toggle("active",j===i);item.querySelector(".map-select").setAttribute("aria-pressed",String(j===i));
        }
        renderMapInspector();scheduleDraw();
      });
      const edit=el("button","Editar","button compact secondary");edit.type="button";edit.setAttribute("aria-label","Editar entrada "+(i+1));edit.addEventListener("click",()=>{
        if(busy)return;mapEditing=i;$("mapTime").value=e.second;$("mapTitle").value=e.title;$("mapArtist").value=e.artist;$("mapBpm").value=e.bpm??"";$("mapKey").value=e.key??"";$("mapAdd").textContent="Guardar edición";$("mapCancelEdit").hidden=false;$("mapTitle").focus();
      });
      const remove=el("button","Quitar","button compact secondary");remove.type="button";remove.setAttribute("aria-label","Quitar entrada "+(i+1));remove.addEventListener("click",()=>{
        if(busy)return;trackMap=trackMap.filter((_,n)=>n!==i);mapSelected=-1;resetMapForm();mapChanged("Entrada retirada del mapa; el audio no cambia.");
      });
      row.append(choose,edit,remove);box.append(row);
    }
    if(!trackMap.length)box.append(el("p","Sin entradas. Usa el cursor y añade un título, o importa una lista con tiempos.","compare-empty"));
    renderMapInspector();updateMapCursor();scheduleDraw();
  }
  function mapChanged(message){
    renderMap();renderMentor();if(selected)renderInspector(selected);renderMinuteDetail();mapMsg(message);
  }
  $("mapUseCursor").addEventListener("click",()=>{$("mapTime").value=String(Math.round(cursor*100)/100);});
  $("mapCancelEdit").addEventListener("click",resetMapForm);
  $("mapAdd").addEventListener("click",()=>{
    if(!report||busy)return;
    try{
      const row={second:$("mapTime").value,artist:$("mapArtist").value,title:$("mapTitle").value,bpm:$("mapBpm").value,key:$("mapKey").value},candidate=trackMap.filter((_,i)=>i!==mapEditing);
      const wasEditing=mapEditing>=0;
      trackMap=SessionCoach.mapEntries([...candidate,row],duration());
      mapSelected=trackMap.findIndex(e=>e.second===Number(SessionCoach.mapTime(row.second).toFixed(3)));
      resetMapForm();mapChanged(wasEditing?"Entrada actualizada.":"Entrada declarada añadida.");
    }catch(e){mapMsg(e.message);}
  });
  $("mapTemplate").addEventListener("click",()=>{
    downloadLocal("time\tartist\ttitle\tbpm\tkey\n","neboa-map-template.tsv","text/tab-separated-values;charset=utf-8");
    mapMsg("Plantilla vacía descargada. Añade tiempos relativos a la grabación, no rutas ni datos privados innecesarios.");
  });
  $("mapExport").addEventListener("click",()=>{
    if(!report||!trackMap.length||busy)return;
    downloadLocal(JSON.stringify(SessionCoach.exportMap(trackMap,duration()),null,2),"neboa-private-track-map.json","application/json");
    mapMsg("Mapa privado exportado por separado: contiene los nombres y tiempos que has introducido. No se ha enviado nada.");
  });

  function historyReset(){
    historyLists=[];$("historyPlaylist").replaceChildren(el("option","Selecciona un archivo"));$("historyPlaylist").firstChild.value="";$("historyPlaylist").disabled=true;
    $("historyTrack").replaceChildren(el("option","Selecciona playlist"));$("historyTrack").firstChild.value="";$("historyTrack").disabled=true;$("historyUse").disabled=true;$("historyStatus").textContent="No se accede a la base de datos de Rekordbox ni a los archivos de música.";
  }
  function historyTracks(){
    const list=$("historyPlaylist").value===""?null:historyLists[Number($("historyPlaylist").value)],select=$("historyTrack");
    select.replaceChildren(el("option","Selecciona pista"));select.firstChild.value="";
    if(list)for(const [i,t] of list.tracks.entries()){const o=el("option",(i+1)+". "+t.title+(t.artist?" — "+t.artist:""));o.value=String(i);select.append(o);}
    select.disabled=!list||busy;$("historyUse").disabled=true;
  }
  $("historyPlaylist").addEventListener("change",historyTracks);
  $("historyTrack").addEventListener("change",()=>{$("historyUse").disabled=busy||$("historyTrack").value==="";});
  $("historyFile").addEventListener("change",async()=>{
    const f=$("historyFile").files[0],sourceReport=report;
    if(!f||!report||busy)return;
    try{
      if(f.size>16*1024*1024)throw Error("Exportación superior a 16 MiB. Exporta una lista más pequeña.");
      const text=await f.text();if(report!==sourceReport||busy)return;
      let lists;
      if(f.name.toLowerCase().endsWith(".xml")){
        if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error("XML con declaraciones externas no admitido.");
        const doc=new DOMParser().parseFromString(text,"application/xml");
        if(doc.querySelector("parsererror"))throw Error("XML no válido.");
        const parsed=DJStudioEngine.parseXML(doc);
        lists=parsed.playlists;
      }else{
        const header=text.replace(/^\uFEFF/,"").split(/\r?\n/,1)[0].toLowerCase();
        if(!/[\t;,]/.test(header)||!/(title|track|name|título|titulo)/.test(header))throw Error("Se requiere una playlist de texto con cabecera de título.");
        lists=[{name:"Lista exportada",tracks:DJStudioEngine.csvRows(text)}];
      }
      historyLists=lists.filter(x=>x.tracks.length&&x.tracks.length<=500).slice(0,100).map(x=>({name:x.name.slice(0,180),tracks:x.tracks.map(t=>({title:t.title.slice(0,180),artist:t.artist.slice(0,120),bpm:t.bpm>=60&&t.bpm<=210?t.bpm:null,key:t.camelot}))}));
      if(!historyLists.length)throw Error("No hay playlists válidas de hasta 500 pistas. Copia el historial a una playlist antes de exportar.");
      const sel=$("historyPlaylist");sel.replaceChildren();
      for(const [i,l] of historyLists.entries()){const o=el("option",l.name+" ("+l.tracks.length+")");o.value=String(i);sel.append(o);}
      sel.disabled=false;sel.value="0";historyTracks();$("historyStatus").textContent="Lista cargada en memoria. Selecciona una pista y confirma manualmente su tiempo en esta grabación.";
    }catch(e){historyReset();$("historyStatus").textContent=e.message;}finally{$("historyFile").value="";}
  });
  $("historyUse").addEventListener("click",()=>{
    if(busy||!report||$("historyTrack").value==="")return;
    const t=historyLists[Number($("historyPlaylist").value)]?.tracks[Number($("historyTrack").value)];
    if(!t)return;
    resetMapForm();$("mapTime").value=String(Math.round(cursor*100)/100);$("mapTitle").value=t.title;$("mapArtist").value=t.artist;$("mapBpm").value=t.bpm??"";$("mapKey").value=t.key??"";
    $("historyStatus").textContent="Metadatos preparados, NO guardados. Confirma el instante escuchando y pulsa Añadir entrada.";
  });
  $("mapFile").addEventListener("change",async()=>{
    const f=$("mapFile").files[0],sourceReport=report;
    try{
      if(!f||!report||busy)return;
      const json=f.name.toLowerCase().endsWith(".json");
      if(f.size>(json?1048576:262144))throw Error(json?"Mapa JSON superior a 1 MiB.":"TSV superior a 256 KiB.");
      const text=await f.text();
      if(sourceReport!==report||busy)throw Error("La sesión ha cambiado. Vuelve a seleccionar el mapa.");
      const imported=json?SessionCoach.importMap(JSON.parse(text),duration()):SessionCoach.parseMapTSV(text,duration());
      if(!imported.length)throw Error("El archivo no contiene entradas.");
      if(trackMap.length&&!window.confirm("¿Reemplazar las "+trackMap.length+" entradas del mapa actual? Guarda primero una copia si la necesitas."))return;
      trackMap=imported;mapSelected=-1;resetMapForm();mapChanged("Mapa importado. Confirma los instantes y que corresponde a esta grabación; la duración no verifica identidad.");
    }catch(e){mapMsg(e.message);}finally{$("mapFile").value="";}
  });
  $("mapDemo").addEventListener("click",()=>{
    if(!report||busy||report.sourceMode!=="synthetic"||trackMap.length)return;
    const d=duration(),bpm=context.genre==="tech-house"?128:145;
    trackMap=SessionCoach.mapEntries([{second:0,artist:"Fictitious Artist A",title:"Synthetic reference A",bpm,key:"8A"},{second:d/2,artist:"Fictitious Artist B",title:"Synthetic reference B",bpm,key:"9A"}],d);
    mapSelected=1;mapChanged("Mapa ficticio: las dos referencias son inventadas para demostrar la interfaz. El audio sigue siendo una señal sintética, no dos pistas.");
  });
  function render(r,notes,{preserveMap=false}={}){
    const retained=preserveMap?trackMap.filter(e=>e.second<r.durationSec):[];
    historyReset();clearLocalPlan();report=r;minutes=[];minuteSelected=0;minutePage=0;minuteDone=new Set(r.minuteReviewed||[]);$("minuteFilter").value="all";trackMap=retained;mapSelected=-1;resetMapForm();mapMsg(retained.length?"Mapa conservado para la misma grabación.":"Las marcas solo se guardan si exportas el mapa; pueden contener nombres privados.");syncContext(r.coachContext||{});report.coachContext={...context};marks=notes.map(m=>({...m}));previous=null;retake=null;$("retakePanel").hidden=true;$("retakeAfter").value=1;$("retakeResult").replaceChildren();$("retakeExport").disabled=true;cursor=0;zoom=1;viewStart=0;selected=null;loop=false;loopIn=null;loopOut=null;reviewed=new Set(r.reviewed||[]);
    $("zoomLabel").textContent="1×";$("cursorReadout").dataset.window="";$("coachCompare").replaceChildren(el("p","Aún no hay una sesión anterior.","compare-empty"));$("previousReport").value="";
    $("coachResults").hidden=false;$("coachEmpty").hidden=true;
    $("reportTitle").textContent=demo?"Sesión de demostración":file?file.name:"Análisis de sesión";
    $("workspace").classList.add("has-report");
    $("sourceSummaryName").textContent=demo?"Demo de laboratorio":file?file.name:"Informe sin grabación";
    $("sourceSummaryMeta").textContent=time(r.durationSec)+" · "+(demo?"Audio sintético":file?"Audio local":"JSON importado");
    sourceExpanded(false);
    $("coachMetrics").classList.add("metrics-collapsed");$("moreMetrics").setAttribute("aria-expanded","false");$("moreMetrics").textContent="Más métricas ＋";
    $("phraseStart").max=r.durationSec;$("phraseStart").value=0;$("phraseBpm").value=r.timeline[0]?.bpm??"";$("phraseBars").value=String(SessionCoach.GENRES[context.genre].bars);$("phraseStatus").textContent="Duración aproximada a tempo constante. Confirma el primer tiempo.";
    $("reportMode").textContent=activeReportMode;$("seekPosition").max=r.durationSec;$("seekPosition").value=0;
    $("playDuration").textContent="/ "+time(r.durationSec);$("waveLabel").textContent=r.waveform?"FORMA DE ONDA · PICOS AGREGADOS":"ENVOLVENTE RMS · SIN FORMA DE ONDA PCM";
    const original=$("originalLoudness");original.replaceChildren();original.hidden=!r.originalLoudness;
    if(r.originalLoudness){const l=r.originalLoudness;original.append(el("div","ORIGINAL / EBU R128","eyebrow"),el("h3",l.integratedLufs+" LUFS · "+l.truePeakDbtp+" dBTP · LRA "+l.rangeLu+" LU"),el("p",SessionCoach.loudnessAdvice(l)),el("p","Medición original importada desde CLI FFmpeg. No se verifica contra el audio desde el navegador.","panel-note"));}
    const s=r.summary;
    const fields=[["DURACIÓN",time(r.durationSec)],["BPM MEDIANO",display(s.bpm)],["RMS",display(s.rmsDbfs," dBFS")],["REGULARIDAD",display(s.pulseRegularity)],["COBERTURA TEMPO",display(s.tempoCoveragePct,"%")],["PICO MUESTRA",display(s.samplePeakDbfs," dBFS")],["CERCA DE ESCALA MÁX.",display(s.nearFullScalePct,"%")],["BALANCE L−R",display(s.stereoBalanceDb," dB")],["RANGO ENERGÍA",display(s.energySpreadDb," dB")]];
    $("coachMetrics").replaceChildren(...fields.map(([name,value])=>{const box=el("div",undefined,"coach-metric");box.append(el("small",name),el("strong",value));return box;}));
    const rows=r.timeline.map(w=>{const tr=el("tr");for(const v of [time(w.startSec)+"–"+time(w.endSec),display(w.rmsDbfs," dB"),w.lowBandRatio===null?"—":Math.round(w.lowBandRatio*100)+"%",display(w.bpm),display(w.regularity),display(w.samplePeakDbfs," dBFS"),display(w.nearFullScalePct,"%")])tr.append(el("td",v));return tr;});
    $("windowRows").replaceChildren(...rows);
    $("findingFilter").value="all";$("reviewFilter").value="all";findingPage=0;setChartMode("energy");setRange(null,null);updateReview();$("findingInspector").replaceChildren(el("p","Selecciona un momento de revisión para ver su contexto."));$("markFinding").disabled=true;
    renderFindings();if(r.findings.length){selectFinding(r.findings[0]);}renderMentor();renderMap();renderMinutes();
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
      for(const entry of trackMap){
        if(entry.second<start||entry.second>end)continue;
        const x=px(g,entry.second);c.strokeStyle="#8ce5d2";c.lineWidth=1;c.setLineDash([2,4]);c.beginPath();c.moveTo(x,0);c.lineTo(x,g.height);c.stroke();c.setLineDash([]);c.fillStyle="#8ce5d2";c.fillRect(x-2,0,4,8);
      }
      if(validRange()&&loopOut>=start&&loopIn<=end){
        c.fillStyle="rgba(140,229,210,.08)";c.fillRect(px(g,loopIn),0,px(g,loopOut)-px(g,loopIn),g.height);
        c.strokeStyle="#8ce5d2";c.setLineDash([4,3]);for(const at of [loopIn,loopOut]){const x=px(g,at);c.beginPath();c.moveTo(x,0);c.lineTo(x,g.height);c.stroke();}c.setLineDash([]);
      }
      c.restore();
    };
    renderBase(wave);renderBase(energy);
    const wc=wave.ctx,mid=wave.height/2,amp=Math.max(1,mid-6);
    wc.save();wc.beginPath();wc.rect(wave.left,0,wave.span,wave.height);wc.clip();wc.strokeStyle="#49425e";wc.beginPath();wc.moveTo(wave.left,mid);wc.lineTo(wave.right,mid);wc.stroke();
    if(r.waveform){
      const samples=r.waveform,bin=r.waveformBinSec||r.durationSec/samples.length;for(let i=0;i<samples.length;i++){const t=(i*bin+Math.min((i+1)*bin,r.durationSec))/2;if(t<start||t>end)continue;const x=px(wave,t),a=samples[i]*amp;wc.strokeStyle=t<=cursor?"#d4c9ff":"#8878c7";wc.lineWidth=Math.max(.65,Math.min(4,wave.span*bin/(end-start)*.72));wc.beginPath();wc.moveTo(x,mid-a);wc.lineTo(x,mid+a);wc.stroke();}
    }else{
      wc.fillStyle="#8878c7";for(const w of r.timeline){const a=Math.pow(10,w.rmsDbfs/20)*amp;wc.fillRect(px(wave,w.startSec),mid-a,Math.max(1,px(wave,w.endSec)-px(wave,w.startSec)),a*2);}
    }
    wc.restore();wc.fillStyle="#818599";wc.font="10px monospace";wc.fillText("AMP",6,13);
    const c=energy.ctx,top=13,bottom=energy.height-25;
    const min=chartMode==="tempo"?Math.floor(r.settings.minBpm/10)*10:Math.min(-36,...r.timeline.map(v=>Math.max(-80,Math.floor(v.rmsDbfs/10)*10)));
    const max=chartMode==="tempo"?Math.ceil(r.settings.maxBpm/10)*10:Math.max(0,...r.timeline.map(v=>Math.ceil(v.samplePeakDbfs/10)*10));
    const normalize=v=>v===null?null:(v-min)/(max-min);
    const step=chartMode==="tempo"?Math.max(10,Math.ceil((max-min)/40)*10):10;
    for(let d=Math.ceil(min/step)*step;d<=max;d+=step){const y=bottom-normalize(d)*(bottom-top);c.strokeStyle="#252735";c.beginPath();c.moveTo(energy.left,y);c.lineTo(energy.right,y);c.stroke();c.fillStyle="#a6a8bb";c.fillText(d+(chartMode==="tempo"?"":" dB"),4,y);}
    if(chartMode!=="levels")for(const v of [0,.5,1]){c.fillStyle="#8ce5d2";c.fillText(chartMode==="tempo"?v.toFixed(1):Math.round(v*100)+"%",energy.right+4,bottom-v*(bottom-top));}
    const divisions=energy.width<480?4:8;for(let i=0;i<=divisions;i++){const x=energy.left+energy.span*i/divisions;c.fillStyle="#a6a8bb";c.fillText(time(start+(end-start)*i/divisions),Math.min(energy.width-40,x-13),energy.height-11);}
    c.save();c.beginPath();c.rect(energy.left,0,energy.span,bottom);c.clip();
    const trace=(get,color)=>{c.strokeStyle=color;c.lineWidth=1.7;c.beginPath();let active=false;for(const win of r.timeline){const v=get(win);if(v===null){active=false;continue;}const x=px(energy,(win.startSec+win.endSec)/2),y=bottom-clamp(v,0,1)*(bottom-top);if(active)c.lineTo(x,y);else{c.moveTo(x,y);active=true;}}c.stroke();};
    if(chartMode==="tempo"){trace(v=>normalize(v.bpm),"#bbadff");trace(v=>v.regularity,"#8ce5d2");}
    else if(chartMode==="levels"){trace(v=>normalize(v.rmsDbfs),"#bbadff");trace(v=>normalize(v.samplePeakDbfs),"#8ce5d2");}
    else{trace(v=>normalize(v.rmsDbfs),"#bbadff");trace(v=>v.lowBandRatio,"#8ce5d2");}
    c.restore();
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
    $("coachMarks").replaceChildren(...marks.map((m,i)=>{const row=el("li"),label=el("span",m.note),jump=el("button",time(m.second),"button compact secondary"),b=el("button","Quitar","button compact secondary");jump.type="button";jump.addEventListener("click",()=>seek(m.second));b.type="button";b.addEventListener("click",()=>{marks.splice(i,1);renderMarks();});row.append(jump,label,b);return row;}));scheduleDraw();
  }
  $("exportReport").addEventListener("click",()=>{
    if(!report)return;
    const blob=new Blob([JSON.stringify({...report,coachContext:{...context},coachRevision:SessionCoach.COACH_REVISION,marks,minuteReviewed:[...minuteDone].sort((a,b)=>a-b),reviewed:[...reviewed].sort((a,b)=>a-b)},null,2)],{type:"application/json"}),u=URL.createObjectURL(blob),a=el("a");a.href=u;a.download="neboa-session-report.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
  });
  $("exportPracticeCSV").addEventListener("click",()=>{
    if(!report)return;
    const blob=new Blob([SessionCoach.practiceCSV(report,marks,[...reviewed])],{type:"text/csv;charset=utf-8"}),u=URL.createObjectURL(blob),a=el("a");a.href=u;a.download="neboa-practice.csv";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
  });

  function runRetake(){
    retake=null;$("retakeExport").disabled=true;
    const box=$("retakeResult");box.replaceChildren();
    if(!report||!previous||busy)return;
    try{
      const a=Number($("retakeAfter").value)-1,b=Number($("retakeBefore").value)-1;
      if(!$("retakeAfter").value.trim()||!$("retakeBefore").value.trim())throw Error("Indica los dos minutos.");
      const compared=SessionCoach.retakeCompare({...report,coachContext:{...context}},previous,a,b);
      retake=compared;
      box.append(el("p",compared.comparable?"Contexto y método compatibles. Confirma que has elegido el mismo pasaje.":"No calculamos diferencias: comparación no equivalente o incompleta.","retake-state"));
      for(const warning of compared.warnings)box.append(el("p",warning,"panel-note"));
      const t=el("table"),head=el("thead"),h=el("tr");
      for(const label of ["Métrica","Antes","Ahora","Δ"])h.append(el("th",label));head.append(h);t.append(head);
      const body=el("tbody");
      for(const row of compared.rows){const tr=el("tr"),fmt=v=>v===null?"—":String(v);
        for(const v of [row.label+(row.unit?" ("+row.unit+")":""),fmt(row.before),fmt(row.after),row.delta===null?"—":(row.delta>0?"+":"")+row.delta])tr.append(el("td",v));
        body.append(tr);
      }
      t.append(body);const wrapper=el("div",undefined,"retake-table");wrapper.append(t);box.append(wrapper,el("p",compared.advice),el("p",compared.limitations,"panel-note"));
      const action=minuteAction("Preparar A/B de la toma actual →",()=>{const m=minutes[compared.currentIndex];if(!m)return;prepareMinuteRange(m.startSec,m.endSec);});
      box.append(action);$("retakeExport").disabled=false;
    }catch(e){box.append(el("p",e.message,"panel-note"));}
  }
  $("retakeGo").addEventListener("click",runRetake);
  for(const id of ["retakeBefore","retakeAfter"])$(id).addEventListener("input",()=>{
    retake=null;$("retakeExport").disabled=true;$("retakeResult").replaceChildren(el("p","Pulsa Comparar para actualizar los resultados.","panel-note"));
  });
  $("retakeExport").addEventListener("click",()=>{if(retake&&!busy)downloadLocal(SessionCoach.retakeText(retake),"neboa-retake-comparison.txt","text/plain;charset=utf-8");});
  $("previousReport").addEventListener("change",async()=>{
    try{
      if(!report||busy)return;const original=report,loaded=await readReport($("previousReport").files[0]);if(original!==report||busy)return;previous=loaded;const box=$("coachCompare");box.replaceChildren();
      if(previous.coachContext?.genre!==context.genre||previous.coachContext?.slot!==context.slot)box.append(el("p","Contexto musical distinto: compara solo objetivos equivalentes, no supongas que un cambio de estilo o momento es una mejora.","panel-note"));
      if(previous.settings.minBpm!==report.settings.minBpm||previous.settings.maxBpm!==report.settings.maxBpm)box.append(el("p","Rangos BPM distintos: comparación del pulso y tempo no directamente equivalente."));
      if(previous.analysisRevision!==report.analysisRevision||!report.analysisRevision)box.append(el("p","Revisión DSP distinta o desconocida: vuelve a analizar ambas sesiones para comparar tempo y pulso con el mismo método.","panel-note"));
      if(previous.analysisMode!==report.analysisMode||!report.analysisMode)box.append(el("p","Motor distinto o desconocido: el remuestreo puede variar; interpreta las diferencias con cautela.","panel-note"));
      if(previous.sourceMode!==report.sourceMode)box.append(el("p","Origen distinto: una demo no equivale a una grabación real.","panel-note"));
      const table=el("table"),header=el("tr");for(const x of ["Métrica","Anterior","Actual","Cambio"])header.append(el("th",x));const thead=el("thead");thead.append(header);table.append(thead);const body=el("tbody");
      for(const [key,name] of [["rmsDbfs","RMS (dBFS)"],["energySpreadDb","Rango energético (dB)"],["nearFullScalePct","Cerca de escala (%)"],["stereoBalanceDb","Balance L−R (dB)"],["bpm","BPM"],["pulseRegularity","Regularidad"]]){
        const a=previous.summary[key],b=report.summary[key],delta=a===null||b===null?"—":(b-a>0?"+":"")+(b-a).toFixed(2),tr=el("tr");for(const x of [name,display(a),display(b),delta])tr.append(el("td",x));body.append(tr);
      }table.append(body);box.append(table);
      $("retakePanel").hidden=false;$("retakeBefore").max=Math.ceil(previous.durationSec/60);$("retakeBefore").value=1;$("retakeAfter").max=Math.ceil(report.durationSec/60);$("retakeAfter").value=clamp(Number($("retakeAfter").value)||1,1,Math.ceil(report.durationSec/60));runRetake();
    }catch(e){previous=null;retake=null;$("retakePanel").hidden=true;$("retakeExport").disabled=true;$("coachCompare").replaceChildren(el("p",e.message));}finally{$("previousReport").value="";}
  });
  document.querySelectorAll('.studio-nav a[href^="#"]').forEach(a=>a.addEventListener("click",e=>{
    if(a.getAttribute("href")!=="#workspace"&&!report){e.preventDefault();$("inputTitle").scrollIntoView({block:"center"});msg("Abre una grabación o prueba la demo para acceder al análisis.");}
  }));
  syncContext(context);enable();
})();
