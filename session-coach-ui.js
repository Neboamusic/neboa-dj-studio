"use strict";
(()=>{
  const $=id=>document.getElementById(id);
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
  const media=$("sessionAudio"),status=$("sessionStatus"),progress=$("sessionProgress");
  const MAX_BYTES=220*1024*1024,MAX_SECONDS=45*60;
  let file=null,url=null,report=null,marks=[],job=0,busy=false,previous=null;
  const time=s=>{const n=Math.max(0,Math.floor(s));return Math.floor(n/60)+":"+String(n%60).padStart(2,"0");};
  const display=(v,suffix="")=>v===null||v===undefined?"—":String(v)+suffix;
  const msg=s=>{status.textContent=s;};
  function enable(){ $("sessionFile").disabled=busy;$("analyzeSession").disabled=busy||!file;$("cancelAnalysis").disabled=!busy;$("demoSession").disabled=busy;$("reportFile").disabled=busy;$("markCurrent").disabled=!file||!Number.isFinite(media.duration); }
  function cancel(){if(!busy)return;job++;$("cancelAnalysis").disabled=true;msg("Cancelando. La decodificación del navegador puede tardar en finalizar.");}
  function start(){if(busy)return null;busy=true;const id=++job;progress.hidden=false;progress.value=0;enable();return id;}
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
    report=null;marks=[];previous=null;$("coachResults").hidden=true;
    if(file){url=URL.createObjectURL(file);media.src=url;media.hidden=false;msg("Archivo local seleccionado: "+file.name);}
    else msg("Selecciona una grabación.");
    enable();
  }
  $("sessionFile").addEventListener("change",()=>choose($("sessionFile").files[0]));
  media.addEventListener("loadedmetadata",enable);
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
      render(result,[]);end(id,"Análisis finalizado. Escucha los intervalos y guarda tu informe si quieres.");
    }catch(e){end(id,"No se pudo completar: "+e.message);}finally{if(context)await context.close().catch(()=>{});}
  });
  $("demoSession").addEventListener("click",async()=>{
    if(busy)return;choose(null);$("sessionFile").value="";
    const id=start();try{
      const opts=options(),core=new SessionCoach.Analyzer(opts);
      // Original synthetic tone bursts; no copyrighted music, no audio file.
      const bpm=(opts.minBpm+opts.maxBpm)/2;
      for(let sec=0;sec<80;sec++){
        alive(id);const a=new Float32Array(SessionCoach.RATE);
        for(let i=0;i<a.length;i++){const t=sec+i/a.length,p=(t*bpm/60)%1;const gain=sec<40?.5:.23;a[i]=gain*Math.exp(-p*16)*Math.sin(2*Math.PI*62*t);}
        core.push(a);progress.value=100*(sec+1)/80;await tick();
      }
      alive(id);render(core.finish(),[]);end(id,"Demo sintética: los datos son de tonos generados, no de una sesión NEBØA.");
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
    // Retain only the documented schema, not arbitrary fields supplied in imported JSON.
    const pick=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,obj[k]]));
    return {schema:SessionCoach.SCHEMA,analysisRateHz:SessionCoach.RATE,windowSec:20,
      settings:SessionCoach.settings(r.settings),durationSec:r.durationSec,
      summary:pick(s,["rmsDbfs","samplePeakDbfs","nearFullScalePct","stereoBalanceDb","energySpreadDb","bpm","pulseRegularity","tempoCoveragePct"]),
      timeline:r.timeline.map(w=>pick(w,["startSec","endSec","rmsDbfs","samplePeakDbfs","nearFullScalePct","lowBandRatio","bpm","regularity"])),
      findings:r.findings.map(f=>pick(f,["startSec","endSec","kind","detail","exercise"])),
      exercises:r.exercises.slice(),limitations:r.limitations.slice(),marks:(r.marks||[]).map(m=>pick(m,["second","note"]))};
  }
  async function readReport(f){if(!f||f.size>16*1024*1024)throw Error("JSON ausente o demasiado grande.");return validate(JSON.parse(await f.text()));}
  $("reportFile").addEventListener("change",async()=>{try{const r=await readReport($("reportFile").files[0]);let linked=false;if(file){try{const d=await meta();linked=Math.abs(d-r.durationSec)<=2;}catch(e){}}if(!linked){choose(null);$("sessionFile").value="";}render(r,r.marks||[]);msg(linked?"Informe importado con audio de duración compatible. Comprueba que sea exactamente la misma grabación.":"Informe importado sin audio. Para escuchar, selecciona primero la grabación y vuelve a importar su JSON.");}catch(e){msg(e.message);}finally{$("reportFile").value="";}});
  function render(r,notes){
    report=r;marks=notes.map(m=>({...m}));previous=null;$("coachCompare").replaceChildren();$("previousReport").value="";
    $("coachResults").hidden=false;
    const s=r.summary;
    const fields=[["DURACIÓN",time(r.durationSec)],["BPM MEDIANO",display(s.bpm)],["COBERTURA TEMPO",display(s.tempoCoveragePct,"%")],["REGULARIDAD",display(s.pulseRegularity)],["RMS",display(s.rmsDbfs," dBFS")],["PICO MUESTRA",display(s.samplePeakDbfs," dBFS")],["CERCA DE ESCALA MÁX.",display(s.nearFullScalePct,"%")],["BALANCE L−R",display(s.stereoBalanceDb," dB")],["RANGO ENERGÍA P90–P10",display(s.energySpreadDb," dB")]];
    $("coachMetrics").replaceChildren(...fields.map(([name,value])=>{const box=el("div",undefined,"coach-metric");box.append(el("small",name),el("strong",value));return box;}));
    const rows=r.timeline.map(w=>{const tr=el("tr");for(const v of [time(w.startSec)+"–"+time(w.endSec),display(w.rmsDbfs," dB"),w.lowBandRatio===null?"—":Math.round(w.lowBandRatio*100)+"%",display(w.bpm),display(w.regularity)])tr.append(el("td",v));return tr;});
    $("windowRows").replaceChildren(...rows);
    const findings=$("coachFindings");findings.replaceChildren();
    if(!r.findings.length)findings.append(el("p","No se detectaron los umbrales de aviso configurados. Esto no demuestra una mezcla perfecta."));
    for(const f of r.findings.slice(0,120)){
      const card=el("div",undefined,"coach-finding"),b=el("button",time(f.startSec)+"–"+time(f.endSec),"secondary-btn");b.type="button";b.disabled=!file;
      b.addEventListener("click",()=>{if(file){media.currentTime=f.startSec;media.play().catch(()=>{});}});
      const info=el("div");info.append(el("strong",({level:"NIVEL",energy:"ENERGÍA",bass:"GRAVES",tempo:"TEMPO",pulse:"PULSO"}[f.kind]||f.kind.toUpperCase())+" · "+f.detail),el("p",f.exercise));card.append(b,info);findings.append(card);
    }
    if(r.findings.length>120)findings.append(el("p","Se muestran 120 avisos; todos están incluidos en el JSON."));
    $("coachExercises").replaceChildren(...r.exercises.map(x=>el("li",x)));
    $("coachLimits").replaceChildren(...r.limitations.map(x=>el("li",x)));
    $("markSecond").max=r.durationSec;$("markSecond").value=0;renderMarks();draw(r);enable();
  }
  function draw(r){
    const canvas=$("energyChart"),c=canvas.getContext("2d");if(!c)return;
    const w=canvas.width,h=canvas.height,left=58,right=w-55,top=15,bottom=h-36,span=right-left;
    c.clearRect(0,0,w,h);c.font="12px monospace";c.textBaseline="middle";
    const min=Math.min(-36,...r.timeline.map(x=>Math.max(-80,Math.floor(x.rmsDbfs/10)*10))),max=0;
    for(let d=Math.ceil(min/10)*10;d<=max;d+=10){const y=bottom-(d-min)/(max-min)*(bottom-top);c.strokeStyle="#26343b";c.beginPath();c.moveTo(left,y);c.lineTo(right,y);c.stroke();c.fillStyle="#a0abb2";c.fillText(d+" dB",5,y);}
    for(const v of [0,.5,1]){c.fillStyle="#eec98c";c.fillText(Math.round(v*100)+"%",right+7,bottom-v*(bottom-top));}
    for(let i=0;i<=5;i++){const x=left+span*i/5;c.fillStyle="#a0abb2";c.fillText(time(r.durationSec*i/5),Math.min(w-50,x-10),h-15);}
    const trace=(get,color)=>{c.strokeStyle=color;c.lineWidth=2;c.beginPath();let active=false;for(const win of r.timeline){const v=get(win);if(v===null){active=false;continue;}const x=left+((win.startSec+win.endSec)/2/r.durationSec)*span,y=bottom-Math.max(0,Math.min(1,v))*(bottom-top);if(active)c.lineTo(x,y);else{c.moveTo(x,y);active=true;}}c.stroke();};
    trace(x=>(x.rmsDbfs-min)/(max-min),"#abf1ec");trace(x=>x.lowBandRatio,"#eec98c");
  }
  $("markCurrent").addEventListener("click",()=>{$("markSecond").value=Math.floor(media.currentTime);});
  $("addMark").addEventListener("click",()=>{
    if(!report)return;const second=Number($("markSecond").value),note=$("markNote").value.trim();
    if(!Number.isFinite(second)||second<0||second>report.durationSec||!note||marks.length>=500){msg("Indica un segundo válido y una nota (hasta 500 marcas).");return;}
    marks.push({second,note});$("markNote").value="";renderMarks();
  });
  function renderMarks(){
    $("coachMarks").replaceChildren(...marks.map((m,i)=>{const row=el("li",time(m.second)+" · "+m.note),b=el("button","Quitar","secondary-btn");b.type="button";b.addEventListener("click",()=>{marks.splice(i,1);renderMarks();});row.append(b);return row;}));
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
  enable();
})();
