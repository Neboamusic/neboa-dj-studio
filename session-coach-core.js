/* NEBØA Session Coach - MIT. Deterministic, local-first DSP; no external services. */
(function(root,factory){
  if(typeof module==="object"&&module.exports) module.exports=factory();
  else root.SessionCoach=factory();
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const RATE=16000, FRAME=160, WINDOW=20, SCHEMA="neboa-session-coach/1", ANALYSIS_REVISION="pulse-modulation-v2";
  const db=v=>20*Math.log10(Math.max(v,1e-8));
  const round=(n,d=2)=>Number(n.toFixed(d));
  function quantile(a,p){if(!a.length)return null;const b=a.slice().sort((x,y)=>x-y),i=(b.length-1)*p,j=Math.floor(i);return b[j]+(b[Math.min(j+1,b.length-1)]-b[j])*(i-j);}
  function settings(o={}){
    const min=Number(o.minBpm??110),max=Number(o.maxBpm??170);
    if(!Number.isFinite(min)||!Number.isFinite(max)||min<60||max>210||max-min<10)throw Error("BPM range must be 60–210 with at least 10 BPM between bounds.");
    return {minBpm:min,maxBpm:max};
  }
  // Autocorrelation of positive, locally normalized onset strength at 100 Hz.
  // This measures regularity of the mixed signal, not the offset between decks.
  function pulse(onsets,opts,modulation){
    // A continuous tone can alias into the 10 ms onset sequence and produce
    // high autocorrelation at a musical lag. Require actual energy modulation
    // over 50 ms blocks before estimating tempo. This is a conservative
    // heuristic, not a proof of rhythm, and may abstain on very steady mixes.
    if(modulation){
      if(modulation.length<100)return {bpm:null,regularity:null};
      const spread=db(Math.sqrt(quantile(modulation,.9)))-db(Math.sqrt(quantile(modulation,.1)));
      if(spread<1.5)return {bpm:null,regularity:null};
    }
    if(onsets.length<1000)return {bpm:null,regularity:null};
    const m=onsets.reduce((a,b)=>a+b,0)/onsets.length;
    const x=onsets.map(v=>v-m);
    const variance=x.reduce((s,v)=>s+v*v,0)/x.length;
    if(variance<1e-5||m<.012)return {bpm:null,regularity:null};
    const lagMin=Math.max(2,Math.floor(6000/opts.maxBpm)),lagMax=Math.ceil(6000/opts.minBpm);
    function corr(lag){let xy=0,xx=0,yy=0;for(let i=lag;i<x.length;i++){const a=x[i],b=x[i-lag];xy+=a*b;xx+=a*a;yy+=b*b;}return xy/Math.sqrt(Math.max(xx*yy,1e-16));}
    let best=-1,lag=lagMin;
    for(let i=lagMin;i<=lagMax;i++){const v=corr(i);if(v>best){best=v;lag=i;}}
    if(best<.20)return {bpm:null,regularity:round(Math.max(0,best),3)};
    const a=corr(lag-1),b=best,c=corr(lag+1),den=a-2*b+c;
    const offset=Math.abs(den)>1e-8?Math.max(-.5,Math.min(.5,.5*(a-c)/den)):0;
    const bpm=6000/(lag+offset);
    if(bpm<opts.minBpm-.5||bpm>opts.maxBpm+.5)return {bpm:null,regularity:round(best,3)};
    return {bpm:round(bpm,1),regularity:round(best,3)};
  }
  // Bounded streaming envelope: merge adjacent full bins when capacity is reached.
  // All bins share the same duration, except the last (possibly partial).
  class PeakEnvelope {
    constructor(){this.binFrames=RATE/10;this.bins=[];this.frames=0;this.peak=0;this.count=0;}
    push(peak){
      this.peak=Math.max(this.peak,Math.min(1,peak));this.frames++;this.count++;
      if(this.frames===this.binFrames){
        this.bins.push(this.peak);this.frames=0;this.peak=0;
        if(this.bins.length===2400){
          const compact=[];for(let i=0;i<2400;i+=2)compact.push(Math.max(this.bins[i],this.bins[i+1]));
          this.bins=compact;this.binFrames*=2;
        }
      }
    }
    finish(){
      const bins=this.frames?[...this.bins,this.peak]:this.bins.slice();
      return {waveform:bins.map(x=>round(x,3)),waveformBinSec:this.binFrames/RATE};
    }
  }
  const csvCell=v=>{
    if(v===null||v===undefined)return '""';
    let s=String(v);
    if(typeof v==="string"&&/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(s))s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  };
  function practiceCSV(report,marks=[],reviewed=[]){
    const checked=new Set(reviewed),rows=[["type","start_s","end_s","category","rms_dbfs","low_band_pct","bpm","regularity","peak_dbfs","near_full_scale_pct","reviewed","detail","exercise"]];
    for(const w of report.timeline)rows.push(["window",w.startSec,w.endSec,"",w.rmsDbfs,w.lowBandRatio===null?null:round(w.lowBandRatio*100,1),w.bpm,w.regularity,w.samplePeakDbfs,w.nearFullScalePct,"","",""]);
    for(const [i,f] of report.findings.entries())rows.push(["review",f.startSec,f.endSec,f.kind,null,null,null,null,null,null,checked.has(i)?"yes":"no",f.detail,f.exercise]);
    for(const m of marks)rows.push(["note",m.second,m.second,"",null,null,null,null,null,null,"",m.note,""]);
    return "\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n")+"\r\n";
  }

  // Genre and slot are declared by the DJ, never inferred from BPM or audio.
  // These are editable search presets and practice heuristics, not genre definitions.
  const GENRES=Object.freeze({
    techno:Object.freeze({label:"Techno",minBpm:130,maxBpm:160,bars:32}),
    "tech-house":Object.freeze({label:"Tech house",minBpm:118,maxBpm:138,bars:16}),
    neutral:Object.freeze({label:"Sin perfil",minBpm:110,maxBpm:170,bars:16})
  });
  const SLOTS=Object.freeze({practice:"Ensayo",warmup:"Warm-up",peak:"Peak time",closing:"Closing"});
  const GOALS=Object.freeze({flow:"Flujo y narrativa",bass:"Intercambio de graves",rhythm:"Continuidad rítmica",phrasing:"Fraseo y entradas",levels:"Ganancia y nivel"});
  const own=(obj,key)=>typeof key==="string"&&Object.hasOwn(obj,key);
  const COACH_REVISION="genre-coach-v1";
  function coachContext(c={}){
    if(!c||typeof c!=="object"||Array.isArray(c))throw Error("Invalid coach context.");
    const genre=c.genre===undefined?"neutral":c.genre,slot=c.slot===undefined?"practice":c.slot,goal=c.goal===undefined?"flow":c.goal;
    if(!own(GENRES,genre)||!own(SLOTS,slot)||!own(GOALS,goal))throw Error("Invalid coach profile, slot or objective.");
    return {genre,slot,goal};
  }
  function phraseRange(start,bpm,bars,duration){
    if(!Number.isFinite(start)||start<0||!Number.isFinite(bpm)||bpm<60||bpm>210||![8,16,32,64].includes(bars)||!Number.isFinite(duration)||duration<10)throw Error("Invalid phrase range.");
    const seconds=bars*4*60/bpm,end=start+seconds;
    if(end>duration+1e-6)throw Error("No hay espacio suficiente hasta el final de la grabación. Elige un inicio anterior o menos compases.");
    return {startSec:round(start,3),endSec:round(Math.min(end,duration),3),seconds:round(seconds,3),bars,bpm};
  }
  const DRILLS={
    techno:{
      energy:["Mantener tensión sin depender del volumen","Ensaya la misma transición dejando que una capa percusiva o textura evolucione durante 16/32 compases. Compara una versión con ganancia fija y otra con el breakdown previsto.","Escucha si se conserva la intención hipnótica y compara el cambio RMS solo cuando buscabas continuidad."],
      bass:["Separar kick y rumble","Ensaya dos intercambios de graves: uno progresivo en 16 compases y otro al cambio de frase. Evita acumular subgraves por defecto; no reduzcas el master para ocultar el choque.","Escucha definición del kick, continuidad del rumble y cambio de graves en ambas tomas."],
      tempo:["Mantener el drive","Alinea dos pistas conocidas por oído; comprueba el beatgrid en tu software. Prueba sostener la mezcla durante 32 compases y corregir pequeñas desviaciones manualmente.","Compara estabilidad del pulso estimado y confirma a oído; no atribuyas el cambio a un deck sin señales separadas."],
      pulse:["Preservar el pulso hipnótico","Repite con menos capas rítmicas simultáneas; introduce hats o percusión gradualmente y escucha si el patrón principal sigue legible.","Compara la regularidad y decide de oído si la polirritmia era intencionada."],
      level:["Controlar la presión sin saturación","Reduce ganancia de canal antes de sumar capas y verifica el nivel de salida en tu mixer. No persigas un RMS fijo.","Comprueba el pico a resolución original y true peak con un medidor independiente; escucha si había distorsión."]
    },
    "tech-house":{
      energy:["Conservar el groove durante el relevo","Repite el intercambio de pistas en 16 compases, manteniendo el patrón de percusión y preparando los breaks o drops. Prueba no solapar dos cambios de arreglo a la vez.","Escucha si el groove conserva continuidad cuando era tu intención; contrasta el RMS de las dos tomas."],
      bass:["Relevar bajo y kick con claridad","Prueba intercambiar las líneas de bajo al cambio de frase, dejando un solo bajo dominante. Ensaya una variante con EQ gradual y otra con relevo más corto.","Escucha si el bajo conserva su movimiento y evita enmascarar kick o voz; compara proporción de graves."],
      tempo:["Sostener el pocket del groove","Alinea dos temas con percusión y swing compatibles. Practica 16 compases por oído, sin confundir el swing deliberado con una pérdida de sincronía.","Compara tempo estimado y escucha la relación entre kick, clap y percusión; confirma el grid en el software DJ."],
      pulse:["Mantener swing y espacio","Repite la mezcla alternando loops de percusión; deja espacio a la voz o al hook y revisa si los transitorios compiten.","Escucha el pocket y compara la regularidad como contexto, no como puntuación del swing."],
      level:["Dejar margen para bajo y hooks","Comprueba los trims antes de solapar dos pistas con kicks fuertes o voces. Ensaya una transición con ganancia estable.","Verifica picos a resolución original y true peak de forma independiente, y escucha distorsión o pérdida de claridad."]
    }
  };
  const GENERIC={
    energy:["Revisar el cambio de energía","Escucha el pasaje y prueba repetirlo con ganancia estable. Decide si el contraste era musicalmente intencionado.","Compara RMS entre tomas de contexto similar y confirma por oído."],
    bass:["Revisar el intercambio de graves","Prueba un relevo de bajos en 16 compases, primero gradual y luego al cambio de frase.","Escucha continuidad de kick y bajo y compara la proporción de graves."],
    tempo:["Practicar sincronía","Alinea dos pistas conocidas y comprueba su grid. Repite la transición por oído.","Compara tempo estimado y escucha la alineación; no presupongas la fase de los decks."],
    pulse:["Revisar la continuidad rítmica","Escucha el pulso y prueba reducir el solapamiento de capas si el cambio no era deliberado.","Confirma por oído; una textura no regular puede ser intencionada."],
    level:["Comprobar margen de nivel","Reduce ganancia antes de sumar pistas y escucha el intervalo.","Verifica picos originales y true peak con medición independiente."]
  };
  const SLOT_TIPS={
    techno:{practice:"Compara dos tomas de una misma transición.",warmup:"Busca una entrada paciente y espacio para el desarrollo posterior; no hace falta aumentar energía constantemente.",peak:"Conserva presión y continuidad, pero deja respirar el set en los cambios deliberados.",closing:"Ensaya una salida con intención: resolver tensión o sostenerla, sin imponer un descenso lineal."},
    "tech-house":{practice:"Compara dos tomas del mismo relevo de groove.",warmup:"Prioriza un groove espacioso y guarda los hooks más densos para cuando sean útiles.",peak:"Escucha la relación entre hook, groove y contraste; no encadenes drops por obligación.",closing:"Decide cómo resolver el groove y la última frase; el final puede conservar o reducir energía."},
    neutral:{practice:"Compara dos tomas en el mismo contexto.",warmup:"Deja espacio para el desarrollo de la sesión.",peak:"Usa contraste con intención; no persigas volumen.",closing:"Define una salida coherente con la intención musical."}
  };
  const GOAL_ORDER={flow:["energy","bass","pulse","tempo"],bass:["bass","energy","pulse","tempo"],rhythm:["pulse","tempo","bass","energy"],phrasing:["energy","tempo","pulse","bass"],levels:["level","energy","bass","pulse","tempo"]};
  function findingAdvice(f,context={}){
    const c=coachContext(context),d=own(GENERIC,f.kind)?(DRILLS[c.genre]||GENERIC)[f.kind]:GENERIC.energy;
    return {title:d[0],exercise:d[1],check:d[2],context:SLOT_TIPS[c.genre][c.slot]};
  }
  function buildCoachPlan(report,context={},reviewed=[]){
    const c=coachContext(context),checked=new Set(reviewed),order=GOAL_ORDER[c.goal];
    const rank=k=>k==="level"?-1:order.includes(k)?order.indexOf(k):99;
    const items=report.findings.map((f,i)=>({f,i})).filter(({f,i})=>!checked.has(i)&&own(GENERIC,f.kind)&&f.endSec>f.startSec)
      .sort((a,b)=>rank(a.f.kind)-rank(b.f.kind)||a.f.startSec-b.f.startSec||a.i-b.i);
    const used=new Set(),tasks=[];
    for(const {f,i} of items){
      if(used.has(f.kind))continue;used.add(f.kind);
      const d=findingAdvice(f,c);
      tasks.push({type:"measured",findingIndex:i,kind:f.kind,startSec:f.startSec,endSec:f.endSec,evidence:f.detail,...d});
      if(tasks.length>=3)break;
    }
    const genre=c.genre==="techno"?"En techno, prueba mantener una textura durante el relevo y variar una sola capa.":c.genre==="tech-house"?"En tech house, prueba reservar espacio para un hook vocal o percusivo y mantener un bajo dominante.":"Prueba cambiar una sola capa cada vez.";
    const manual={
      flow:["Diseña el arco de tu set",genre+" Marca de oído una entrada, un momento de tensión y una resolución. No hay un arco obligatorio.","Vuelve a escuchar la selección sin mirar los medidores y anota si la narrativa responde a tu intención."],
      bass:["Compara dos relevos de bajos",genre+" Elige manualmente dos pistas y graba las variantes de EQ.","Compara claridad y proporción de graves sin asumir que una cifra más alta es mejor."],
      rhythm:["Ensaya continuidad por oído","Elige dos pistas con grid verificado. Practica 16 y 32 compases, con y sin corrección manual.","Graba ambas tomas; escucha transitorios y usa señales separadas si quieres evaluar fase."],
      phrasing:["Entrena el cambio de frase","Identifica manualmente el primer tiempo de una frase y ensaya entradas de 8, 16 o 32 compases. "+genre,"Confirma las entradas de oído. Los rangos calculados son aproximados, no detecciones de downbeat."],
      levels:["Comprueba ganancia y headroom","Graba una mezcla con trims estables y evita sumar ganancias innecesarias.","Verifica el true peak original en un medidor independiente; no uses RMS como objetivo universal."]
    }[c.goal];
    tasks.push({type:"manual",kind:c.goal,title:manual[0],exercise:manual[1],check:manual[2],context:SLOT_TIPS[c.genre][c.slot]});
    return {revision:COACH_REVISION,context:c,tasks,remaining:items.length,limitations:"Consejos por reglas, no IA generativa. Perfil y momento declarados; mediciones de 20 s no identifican decks, frases exactas ni calidad artística."};
  }
  function coachBrief(report,context={},reviewed=[]){
    const plan=buildCoachPlan(report,context,reviewed),c=plan.context,lines=[
      "NEBOA DJ Studio / local coaching brief", "Source: "+(report.sourceMode==="synthetic"?"synthetic demo":report.sourceMode==="recording"?"recording (user-declared/imported)":"unknown"),
      "Genre (DJ-selected): "+GENRES[c.genre].label,"Slot: "+SLOTS[c.slot],"Goal: "+GOALS[c.goal],"DSP revision: "+(report.analysisRevision||"unknown"),
      "Duration: "+report.durationSec+" s; BPM estimate: "+(report.summary.bpm??"unknown")+"; coverage: "+(report.summary.tempoCoveragePct??"unknown")+"%; RMS: "+report.summary.rmsDbfs+" dBFS",
      "Coach method: "+plan.revision+". No audio, names, personal notes or paths are included by default.",
      "Task: act as a constructive DJ practice mentor. Treat the following measurements as review hypotheses; ask about musical intent. Do not invent track IDs, decks, EQ settings, beat phase, key or exact phrase boundaries. Suggest practice and a listening check; never grade artistic quality."
    ];
    for(const t of plan.tasks){
      // Do not export arbitrary strings from imported reports, notes or filenames.
      // Only fixed advice and bounded numeric evidence leave in this brief.
      if(t.type==="measured"){
        lines.push("","REVIEW CANDIDATE "+t.kind+" "+t.startSec+"–"+t.endSec+" s");
        const windows=report.timeline.filter(w=>w.startSec<t.endSec&&w.endSec>t.startSec);
        const selected=windows.length<=3?windows:[windows[0],windows[Math.floor(windows.length/2)],windows.at(-1)];
        for(const w of selected)lines.push("Window "+w.startSec+"–"+w.endSec+" s: RMS "+w.rmsDbfs+" dBFS; bass "+(w.lowBandRatio===null?"unknown":round(w.lowBandRatio*100,1)+"%")+"; BPM "+(w.bpm??"unknown")+"; pulse "+(w.regularity??"unknown")+"; sample peak "+w.samplePeakDbfs+" dBFS");
      }else lines.push("","MANUAL PRACTICE (not an automatic detection)");
      lines.push(t.title,t.exercise,"Check: "+t.check,t.context);
    }
    lines.push("",plan.limitations,"Only share this text with an external model if you intend to; the application sends nothing.");
    return lines.join("\n")+"\n";
  }

  // Session map is user-declared, separate from DSP and from the default report.
  const MAP_SCHEMA="neboa-session-map/1", MAX_MAP=500;
  function mapTime(v){
    if(typeof v==="number")return v;
    if(typeof v!=="string"||!v.trim())throw Error("Indica el tiempo de entrada.");
    const text=v.trim(),parts=text.split(":");
    if(parts.length===1&&/^\d+(?:\.\d+)?$/.test(text))return Number(text);
    if(parts.length>=2&&parts.length<=3&&parts.every((x,i)=>i===parts.length-1?/^\d{2}(?:\.\d+)?$/.test(x):/^\d+$/.test(x))){
      const n=parts.map(Number);if(n.slice(1).some(x=>x>=60))throw Error("Tiempo inválido: usa segundos, mm:ss o hh:mm:ss.");
      return n.reduce((a,b)=>a*60+b,0);
    }
    throw Error("Tiempo inválido: usa segundos, mm:ss o hh:mm:ss.");
  }
  function mapEntries(rows,duration){
    if(!Number.isFinite(duration)||duration<10||duration>86400||!Array.isArray(rows)||rows.length>MAX_MAP)throw Error("Mapa inválido o superior a 500 entradas.");
    const text=(x,max,required=false)=>{
      if(x==null)x="";
      if(typeof x!=="string"||x.length>max||/[\x00-\x1f\x7f]/.test(x))throw Error("Texto de pista inválido o demasiado largo.");
      x=x.trim();if(required&&!x)throw Error("Indica un título.");return x;
    };
    const result=rows.map(row=>{
      if(!row||typeof row!=="object"||Array.isArray(row))throw Error("Entrada inválida.");
      const at=mapTime(row.second);
      if(!Number.isFinite(at)||at<0||at>=duration)throw Error("La entrada debe estar dentro de la grabación.");
      const second=round(at,3);if(second>=duration)throw Error("Tiempo fuera de la grabación tras redondeo.");
      let bpm=null;
      if(row.bpm!=null&&row.bpm!==""){
        if(typeof row.bpm!=="number"&&!(typeof row.bpm==="string"&&/^\d+(?:\.\d+)?$/.test(row.bpm.trim())))throw Error("BPM de pista inválido.");
        bpm=Number(row.bpm);if(!Number.isFinite(bpm)||bpm<60||bpm>210)throw Error("BPM de pista: 60–210 o vacío.");bpm=round(bpm,2);
      }
      const key=text(row.key,3).toUpperCase();
      if(key&&!/^(?:[1-9]|1[0-2])[AB]$/.test(key))throw Error("Tonalidad: usa Camelot 1A–12B o vacío.");
      return {second,artist:text(row.artist,120),title:text(row.title,180,true),bpm,key:key||null};
    }).sort((a,b)=>a.second-b.second);
    if(result.some((r,i)=>i>0&&r.second===result[i-1].second))throw Error("Dos entradas tienen el mismo tiempo. Corrige el mapa.");
    return result;
  }
  function parseMapTSV(input,duration){
    if(typeof input!=="string"||input.length>262144)throw Error("TSV superior a 256 KiB.");
    const lines=input.replace(/^\uFEFF/,"").split(/\r?\n/).filter(x=>x.trim());
    if(!lines.length||lines[0].trim().toLowerCase()!=="time\tartist\ttitle\tbpm\tkey")throw Error("Cabecera TSV requerida: time, artist, title, bpm, key (tabuladores).");
    if(lines.length>MAX_MAP+1)throw Error("Máximo 500 entradas.");
    return mapEntries(lines.slice(1).map((line,i)=>{
      const cells=line.split("\t");if(cells.length!==5)throw Error("TSV: cinco columnas en fila "+(i+2)+".");
      return {second:cells[0],artist:cells[1],title:cells[2],bpm:cells[3],key:cells[4]};
    }),duration);
  }
  function exportMap(entries,duration){
    return {schema:MAP_SCHEMA,durationSec:duration,provenance:"user-declared",entries:mapEntries(entries,duration)};
  }
  function importMap(value,duration){
    if(!value||value.schema!==MAP_SCHEMA||value.provenance!=="user-declared"||!Number.isFinite(value.durationSec)||Math.abs(value.durationSec-duration)>.01)throw Error("Mapa incompatible: duración o esquema distinto. Confirma la grabación original.");
    return mapEntries(value.entries,duration);
  }
  function mapRelation(a,b){
    if(!a||!b)return "Sin tonalidad declarada de ambas pistas.";
    if(a===b)return "Misma clave Camelot declarada.";
    const n=parseInt(a,10),m=parseInt(b,10),d=Math.min((n-m+12)%12,(m-n+12)%12),la=a.slice(-1),lb=b.slice(-1);
    if(n===m&&la!==lb)return "Relativa mayor/menor según metadatos declarados.";
    if(d===1&&la===lb)return "Vecinas Camelot según metadatos declarados.";
    return "Cruce Camelot: comprueba el solapamiento por oído.";
  }
  function mapTransition(report,entries,index,context={}){
    const c=coachContext(context);
    if(!Number.isInteger(index)||index<1||index>=entries.length)throw Error("Selecciona una entrada con pista anterior.");
    const prev=entries[index-1],next=entries[index],at=next.second;
    // Compare only complete adjacent windows within 40 seconds and between
    // declared entry marks. They still describe the mixed master, not decks.
    const left=Math.max(prev.second,at-40),right=Math.min(entries[index+1]?.second??report.durationSec,at+40);
    const full=w=>Math.abs(w.endSec-w.startSec-20)<1e-6;
    const before=report.timeline.filter(w=>full(w)&&w.startSec>=left-1e-6&&w.endSec<=at+1e-6).at(-1)||null;
    const after=report.timeline.find(w=>full(w)&&w.startSec>=at-1e-6&&w.endSec<=right+1e-6)||null;
    const delta=before&&after?{rmsDb:round(after.rmsDbfs-before.rmsDbfs,2),bassPp:before.lowBandRatio==null||after.lowBandRatio==null?null:round((after.lowBandRatio-before.lowBandRatio)*100,1),bpm:before.bpm==null||after.bpm==null?null:round(after.bpm-before.bpm,1)}:null;
    const startSec=Math.max(prev.second,at-20),endSec=Math.min(entries[index+1]?.second??report.durationSec,at+20);
    const related=report.findings.map((f,i)=>({f,i})).filter(({f})=>f.endSec>startSec&&f.startSec<endSec).map(({i})=>i);
    const technique=c.genre==="techno"?"Ensaya el relevo de kick/rumble y de una textura a la vez. Compara 16 y 32 compases sin imponer una subida de volumen.":c.genre==="tech-house"?"Ensaya dos relevos de bajo manteniendo el pocket; deja espacio a hooks y percusión y comprueba el cambio de frase.":"Repite el relevo de bajos y escucha la continuidad de las dos pistas.";
    return {index,at,prev,next,startSec,endSec,before,after,delta,related,
      keyAdvice:mapRelation(prev.key,next.key),trackBpmDelta:prev.bpm===null||next.bpm===null?null:round(next.bpm-prev.bpm,2),technique,
      slotAdvice:SLOT_TIPS[c.genre][c.slot],limitations:"Entradas declaradas, no identificación de audio ni límites de mezcla. Ventanas completas del máster; BPM/key de pista no equivalen a tempo/tonalidad durante la mezcla."};
  }
  function mapCandidates(entries,start,end){
    return entries.filter(e=>e.second>=start&&e.second<end);
  }

  // Minute Coach: group existing 20-second measurements; never synthesize finer audio data.
  const MINUTE_REVISION="minute-coach-v1";
  // [topic, title, drill, listening check]. These are optional artistic checks,
  // not conclusions about instrumentation, arrangement or an individual deck.
  const LISTENING={
    techno:[
      ["flow","Tensión sin prisa","Escucha si este minuto sostiene una idea. Repite el tramo variando una sola textura o capa de percusión durante 16/32 compases.","Compara dos tomas a volumen percibido similar; decide cuál conserva mejor la tensión que buscabas."],
      ["bass","Kick y rumble","Ensaya un relevo de graves progresivo y otro al cambio de frase; si hay solapamiento, prueba dejar un solo grave dominante.","Escucha el ataque del kick y la cola del rumble; compara la proporción de graves sin buscar una cifra universal."],
      ["rhythm","Drive y espacio rítmico","Cuenta los tiempos y mantén una referencia rítmica mientras introduces hats o percusión gradualmente. Prueba reducir una capa si compite con otra.","Comprueba por oído si el pulso sigue legible; una polirritmia deliberada no es un fallo."],
      ["phrasing","Frases largas y microvariación","Marca tú el primer tiempo de una frase y ensaya el relevo a 16 y 32 compases. Cambia una sola decisión de entrada.","Escucha si se conserva la continuidad de la frase; usa Phrase Lab con un BPM confirmado."],
      ["levels","Presión con margen","Graba una variante manteniendo estable la ganancia de canal y ajusta el trim antes de sumar capas si lo necesitas.","Iguala volumen de escucha; comprueba el true peak original con un medidor independiente."],
      ["flow","Contraste y respiración","Escucha si conviene conservar la densidad o abrir un espacio deliberado. Ensaya una retirada de una capa sin imponer un breakdown.","Comprueba si el contraste prepara lo que viene después y sigue tu intención."],
      ["phrasing","Efectos y salidas limpias","Si utilizaste delay o reverb, escucha sus colas alrededor del cambio; ensaya una variante con menos efecto y otra con una salida más larga.","Verifica que las colas no oculten el kick ni la entrada siguiente; el audio no identifica qué efecto se usó."],
      ["rhythm","Disciplina de mezcla larga","Prueba dos tomas con la misma pareja de pistas: una con menos capas simultáneas y otra con una mezcla más prolongada.","Escucha el groove sin mirar la pantalla; la regularidad medida no demuestra sincronía entre decks."],
      ["bass","EQ sin vaciar la mezcla","Si al relevar el grave pierdes peso, prueba una retirada de graves menos profunda y otra más rápida, con el kick principal como referencia.","Comprueba por oído si el centro del grave sigue definido. No deduzcas la posición del EQ de la proporción de graves."],
      ["levels","Capas sin compensar con el master","En una repetición, limita los cambios de trim a un canal y deja el master estable. Escucha si al sumar capas aparece distorsión o falta de margen.","Anota los ajustes reales de la mesa y compara el nivel original; no deduzcas los ajustes del máster grabado."],
      ["flow","Espacio en medios y textura","Si dos texturas compiten, prueba ceder espacio en los medios de una sola pista o reducir su tiempo de solapamiento.","Escucha si gana claridad sin perder densidad hipnótica; no afirmamos que haya choque espectral."],
      ["phrasing","Entrada y retirada de percusión","Elige por oído una frase con cambios de percusión y ensaya retirar una capa al final de 8 o 16 compases antes de la entrada siguiente.","Compara la continuidad; no uses la rejilla de minutos como rejilla de fraseo."]
    ],
    "tech-house":[
      ["flow","Groove con intención","Escucha si el movimiento invita a seguir bailando. Ensaya un relevo que mantenga una referencia de percusión y reserve el contraste para un cambio de arreglo.","Compara a oído la continuidad del pocket y del hook, si lo hay."],
      ["bass","Relevo de bassline","Repite la mezcla con una línea de bajo dominante; compara un intercambio gradual con otro al cambio de frase.","Escucha la relación kick-bajo y si se pierde el movimiento de la línea melódica."],
      ["rhythm","Swing y pocket","Cuenta el pulso, escucha clap y hats si están presentes y prueba ajustar la entrada por oído. No fuerces el swing de una pista a ser idéntico al de otra.","Confirma la relación de los transitorios y separa una síncopa intencional de una desviación de mezcla."],
      ["phrasing","Entradas y hooks","Marca un inicio de frase verificado y ensaya a 8 y 16 compases. Si hay voces o hooks, prueba evitar que dos frases compitan.","Escucha el relevo y comprueba si la entrada tiene sentido musical, no solo matemático."],
      ["levels","Ganancia y claridad","Graba una variante con trims estables y evita sumar ganancias innecesarias al superponer pistas.","Compara claridad de percusión y bajo a igual volumen percibido; mide true peak en el original."],
      ["flow","Contraste de arreglos","Escucha si los cambios de arreglo se complementan. Ensaya reservar un hook o un break para otra frase en lugar de superponerlos por defecto.","Evalúa el espacio y el interés musical; no hay una frecuencia ideal de drops."],
      ["phrasing","Efectos al servicio del groove","Si aplicaste eco o filtro, prueba una toma con menos efecto durante la salida y otra dejando respirar el hook.","Escucha si las colas tapan el siguiente golpe; no presupongas que se utilizó un efecto."],
      ["rhythm","Percusión sin competencia","Ensaya una mezcla corta y otra más larga con percusión compatible. Retira una capa si el patrón se vuelve confuso.","Escucha si mantiene el pocket; la variación rítmica por sí sola no indica un error."],
      ["bass","EQ y recuperación del bajo","Prueba anticipar o retrasar el relevo de bajos una frase, evitando sumar dos líneas dominantes sin intención.","Escucha si el regreso del grave mantiene el groove; no se puede inferir la posición de los filtros."],
      ["levels","Control de ganancias entre arreglos","Si entra un hook más denso, compara una toma con trim de entrada ajustado previamente y otra sin esa corrección.","Iguala volumen de escucha y compara claridad; comprueba el medidor original antes de decidir."],
      ["flow","Espacio para la voz o el motivo","Si aparecen voces o hooks, ensaya una versión con solapamiento más corto y otra dejando un puente de percusión.","Escucha si los motivos se entienden y si el cambio conserva el groove; no detectamos voces automáticamente."],
      ["phrasing","Relevo de hook y break","Elige el inicio de frase tú mismo y prueba cambiar de pista antes del break frente a después de su resolución.","Anota la intención de cada toma; el momento del break debe comprobarse escuchando."]
    ],
    neutral:[
      ["flow","Intención y contraste","Escucha qué idea musical querías desarrollar; ensaya una variante cambiando solo una capa.","Compara a igual volumen percibido."],
      ["bass","Relevo de graves","Prueba un cambio progresivo y otro al inicio de frase.","Comprueba a oído la definición de kick y bajo."],
      ["rhythm","Continuidad por oído","Cuenta el pulso y practica una entrada con grid comprobado.","Escucha el resultado; no deduzcas la fase entre decks."],
      ["phrasing","Entrada de frase","Marca el primer tiempo a oído y ensaya 8/16/32 compases.","Comprueba el punto de entrada sin asumir downbeat detectado."],
      ["levels","Margen de nivel","Ensaya con trims estables y revisa el nivel original.","Confirma true peak con medición independiente."]
    ]
  };
  function minuteTime(s){
    const ms=Math.max(0,Math.round(s*1000)),t=Math.floor(ms/1000),m=Math.floor(t/60),ss=String(t%60).padStart(2,"0")+(ms%1000?"."+String(ms%1000).padStart(3,"0").replace(/0+$/,""):"");
    return m>=60?Math.floor(m/60)+":"+String(m%60).padStart(2,"0")+":"+ss:m+":"+ss;
  }
  function metricRange(windows,key,scale=1){
    const a=windows.map(w=>w[key]).filter(v=>typeof v==="number"&&Number.isFinite(v));
    return a.length?[round(Math.min(...a)*scale,2),round(Math.max(...a)*scale,2)]:null;
  }
  function rangeLabel(a,unit=""){return a===null?"sin estimación":a[0]===a[1]?a[0]+unit:a[0]+" a "+a[1]+unit;}
  function windowEvidence(w){
    return minuteTime(w.startSec)+"–"+minuteTime(w.endSec)+": RMS "+w.rmsDbfs+" dBFS; graves "+(w.lowBandRatio==null?"—":round(w.lowBandRatio*100,1)+"%")+"; tempo "+(w.bpm??"—")+" BPM; pulso "+(w.regularity??"—")+"; pico "+w.samplePeakDbfs+" dBFS; cerca de escala "+w.nearFullScalePct+"%.";
  }

  function minuteObservation(kind,windows){
    if(!windows.length)return "El intervalo del aviso no tiene ventanas originales disponibles.";
    const a=windows[0],b=windows.at(-1),signed=(v,u)=> (v>0?"+":"")+round(v,2)+u;
    if(kind==="level"){
      const max=Math.max(...windows.map(w=>w.nearFullScalePct)),peak=Math.max(...windows.map(w=>w.samplePeakDbfs));
      return "Hasta "+round(max,4)+"% de muestras cerca de escala máxima y pico de "+peak+" dBFS tras remuestreo. Comprueba los niveles en el original; no es una medición de true peak ni una prueba de distorsión.";
    }
    if(windows.length<2)return "Solo una ventana original disponible; no se afirma una dirección de cambio.";
    if(kind==="energy"){
      const delta=b.rmsDbfs-a.rmsDbfs;
      return "RMS entre primera y última ventana: "+signed(delta," dB")+". "+(delta<0?"Si querías mantener presión, escucha el relevo y contrasta una toma con ganancia estable. Una caída deliberada puede ser correcta.":delta>0?"Si buscabas continuidad, prueba sumar capas sin compensar con el master. Una subida intencionada también es válida.":"Sin cambio neto entre esas ventanas; escucha el contexto.");
    }
    if(kind==="bass"&&a.lowBandRatio!==null&&b.lowBandRatio!==null){
      const delta=(b.lowBandRatio-a.lowBandRatio)*100;
      return "Proporción de graves: "+signed(delta," pp")+". "+(delta>0?"Escucha si el nuevo grave aporta peso o enmascara el kick; prueba separar las dos líneas.":delta<0?"Escucha si el relevo deja un hueco buscado o pierde peso; prueba una entrada más gradual.":"Comprueba de oído el solapamiento.")+" La proporción no mide ajustes de EQ.";
    }
    if(kind==="tempo"&&a.bpm!==null&&b.bpm!==null)return "Tempo estimado: "+a.bpm+" → "+b.bpm+" BPM ("+signed(b.bpm-a.bpm," BPM")+"). Confirma si era una aceleración/frenada intencionada, una diferencia de arreglo o una estimación ambigua antes de cambiar pitch.";
    if(kind==="pulse"&&a.regularity!==null&&b.regularity!==null)return "Autocorrelación del pulso: "+a.regularity+" → "+b.regularity+". Escucha el patrón antes de corregir: un break, swing o polirritmia deliberados pueden modificar la estimación.";
    return "Faltan valores comparables para cuantificar la dirección. No atribuyas el aviso a una causa sin escucharlo.";
  }
  function minuteReviews(report,context={},reviewed=[]){
    const c=coachContext(context),d=report.durationSec;
    if(!Number.isFinite(d)||d<10||d>86400)throw Error("Duración inválida para Minute Coach.");
    const checked=new Set(reviewed),count=Math.ceil(d/60),minutes=Array.from({length:count},(_,index)=>({index,startSec:index*60,endSec:Math.min(d,(index+1)*60),windows:[],findings:[]}));
    // Validated reports have contiguous windows of at most 20.01 s. When an
    // imported window crosses a minute, show its original extent, not a split measurement.
    for(const w of report.timeline){
      for(let i=Math.max(0,Math.floor(w.startSec/60));i<count&&i*60<w.endSec;i++)minutes[i].windows.push(w);
    }
    for(const [index,f] of report.findings.entries()){
      // The DSP emits single-window or adjacent-pair findings, never hour-long alerts.
      if(!own(GENERIC,f.kind)||!(f.endSec>f.startSec)||f.endSec-f.startSec>40.02)continue;
      for(let i=Math.max(0,Math.floor(f.startSec/60));i<count&&i*60<f.endSec;i++)minutes[i].findings.push({f,index});
    }
    const order=GOAL_ORDER[c.goal],rank=k=>k==="level"?-1:order.includes(k)?order.indexOf(k):99;
    const library=LISTENING[c.genre];
    return minutes.map(m=>{
      const w=m.windows,metrics={rms:metricRange(w,"rmsDbfs"),bass:metricRange(w,"lowBandRatio",100),bpm:metricRange(w,"bpm"),pulse:metricRange(w,"regularity"),peak:metricRange(w,"samplePeakDbfs"),near:metricRange(w,"nearFullScalePct")};
      const tempoWindows=w.filter(v=>v.bpm!==null).length;
      const activeWindows=w.filter(v=>v.rmsDbfs>-70&&v.endSec-v.startSec>=10).length;
      const groups=new Map();
      for(const x of m.findings){const list=groups.get(x.f.kind)||[];list.push(x);groups.set(x.f.kind,list);}
      const advice=[];
      for(const [kind,items] of [...groups.entries()].sort((a,b)=>rank(a[0])-rank(b[0]))){
        const {f,index}=items.find(x=>!checked.has(x.index))||items[0],drill=findingAdvice(f,c);
        // Use the exact source finding interval. The adjacent source window may
        // lie in another minute; retain its actual timestamp in the evidence.
        const startBucket=Math.max(0,Math.floor(f.startSec/60)),endBucket=Math.min(count-1,Math.floor((f.endSec-1e-6)/60));
        const sourceWindows=[...new Set(minutes.slice(startBucket,endBucket+1).flatMap(x=>x.windows))].filter(v=>v.endSec>f.startSec&&v.startSec<f.endSec).sort((a,b)=>a.startSec-b.startSec);
        const evidence=(sourceWindows.length<=4?sourceWindows:[sourceWindows[0],sourceWindows[1],sourceWindows.at(-2),sourceWindows.at(-1)]).map(windowEvidence);
        advice.push({type:"measured",kind,title:drill.title,observation:minuteObservation(kind,sourceWindows),exercise:drill.exercise,check:drill.check,context:drill.context,startSec:f.startSec,endSec:f.endSec,findingIndex:index,count:items.length,reviewedCount:items.filter(x=>checked.has(x.index)).length,evidence});
      }
      if(!tempoWindows){
        advice.push({type:"coverage",kind:"tempo",title:"Tempo no estimado en este tramo",exercise:"Cuenta el pulso de oído o comprueba el BPM y grid en tu software DJ. Si quieres ensayar una frase, introduce el BPM verificado en Phrase Lab.",check:"No atribuyas el resultado a un mal beatmatching: puede faltar modulación o haber silencio, un breakdown o un tramo demasiado corto.",context:"La ausencia de estimación es una limitación del método.",startSec:m.startSec,endSec:m.endSec,evidence:["0 de "+w.length+" ventanas con estimación BPM."]});
      }else if(tempoWindows<w.length){
        advice.push({type:"coverage",kind:"tempo",title:"Cobertura parcial de tempo",exercise:"Escucha primero las ventanas sin estimación y confirma por oído dónde reaparece una referencia rítmica.",check:"Compara solo las ventanas con BPM estimado; no rellenes los huecos con el tempo de una pista.",context:"No equivale a detectar una pérdida de ritmo.",startSec:m.startSec,endSec:m.endSec,evidence:[tempoWindows+" de "+w.length+" ventanas con estimación BPM."]});
      }
      const focus=library.filter(t=>t[0]===c.goal);
      const first=focus[m.index%focus.length]||library[m.index%library.length];
      const other=library.filter(t=>t[0]!==first[0]);
      const second=other[m.index%other.length];
      for(const t of [first,second]){
        advice.push({type:"manual",kind:t[0],title:t[1],exercise:t[2],check:t[3],context:SLOT_TIPS[c.genre][c.slot],startSec:m.startSec,endSec:m.endSec,evidence:[]});
      }
      return {index:m.index,startSec:m.startSec,endSec:m.endSec,partial:m.endSec-m.startSec<60,windows:w,metrics,tempoWindows,activeWindows,findings:m.findings.map(x=>x.index),pending:m.findings.filter(x=>!checked.has(x.index)).length,advice};
    });
  }
  function minuteReport(report,context={},reviewed=[],minuteDone=[]){
    const c=coachContext(context),minutes=minuteReviews(report,c,reviewed),done=new Set(minuteDone);
    const lines=["NEBØA DJ Studio / Minute Coach","Method: "+MINUTE_REVISION+" | DSP: "+(report.analysisRevision||"unknown"),
      "Source: "+(report.sourceMode==="synthetic"?"synthetic demo":report.sourceMode==="recording"?"recording (declared/imported)":"unknown"),
      "Profile: "+GENRES[c.genre].label+" | "+SLOTS[c.slot]+" | "+GOALS[c.goal],
      "Duration: "+report.durationSec+" s. Minutes are summaries of original 20-second windows, not new detections.",
      "Los avisos son hipótesis, no errores demostrados. Las tareas manuales no son detecciones. No incluye nombres de pistas, rutas, audio ni notas personales."];
    if(report.originalLoudness){const l=validateLoudness(report.originalLoudness);lines.push("Sonoridad original FFmpeg EBU R128: "+l.integratedLufs+" LUFS integrados; LRA "+l.rangeLu+" LU; true peak "+l.truePeakDbtp+" dBTP.",loudnessAdvice(l));}
    for(const m of minutes){
      lines.push("","MINUTO "+(m.index+1)+" | "+minuteTime(m.startSec)+"–"+minuteTime(m.endSec)+(m.partial?" (parcial)":"")+" | "+(done.has(m.index)?"Revisado":"Pendiente"),
        "RMS "+rangeLabel(m.metrics.rms," dBFS")+" | graves "+rangeLabel(m.metrics.bass,"%")+" | tempo "+rangeLabel(m.metrics.bpm," BPM")+" | ventanas con BPM "+m.tempoWindows+"/"+m.windows.length,
        "Avisos del método: "+m.findings.length+"; pendientes: "+m.pending+".");
      for(const w of m.windows)lines.push(windowEvidence(w));
      if(report.structure){
        const changes=report.structure.changes.filter(x=>x.second>=m.startSec&&x.second<m.endSec);
        for(const x of changes){
          const bass=x.bassBefore===null||x.bassAfter===null?"sin comparación":round(x.bassAfter-x.bassBefore,1)+" pp";
          lines.push("CAMBIO FINO CANDIDATO · "+minuteTime(x.second)+" ("+minuteTime(x.startSec)+"–"+minuteTime(x.endSec)+"): RMS "+round(x.rmsAfter-x.rmsBefore,2)+" dB, graves "+bass+". Escucha ambos lados: puede ser silencio, intro, cierre o arreglo, no una transición identificada. "+(c.genre==="tech-house"?"Comprueba continuidad del bassline, pocket y hooks.":"Comprueba relevo de kick/rumble, densidad y tensión."));
        }
        const phases=report.structure.phases.filter(x=>x.startSec>=m.startSec&&x.startSec<m.endSec);
        for(const x of phases)lines.push("PULSO CANDIDATO · ventana "+minuteTime(x.startSec)+"–"+minuteTime(x.endSec)+": "+x.bpm+" BPM; desplazamiento "+x.offsetSec+" s; concentración "+x.concentration+". No identifica el primer tiempo del compás.");
        if(!changes.length)lines.push("Sin candidato de cambio fino; las mezclas graduales pueden pasar inadvertidas.");
      }
      for(const a of m.advice){
        lines.push((a.type==="measured"?"AVISO DEL INFORME":a.type==="coverage"?"COBERTURA":"PRÁCTICA MANUAL")+" · "+minuteTime(a.startSec)+"–"+minuteTime(a.endSec)+" · "+a.title,...a.evidence,...(a.observation?[a.observation]:[]),a.exercise,"Comprueba: "+a.check,a.context);
      }
    }
    return lines.join("\n")+"\n";
  }

  // Compare DJ-selected takes. Only like-for-like original windows count.
  const RETAKE_REVISION="retake-v1";
  function retakeCompare(current,baseline,currentIndex,baselineIndex){
    const c=coachContext(current.coachContext||{}),b=coachContext(baseline.coachContext||{});
    const range=(r,i)=>{
      if(!Number.isInteger(i)||i<0||i>=Math.ceil(r.durationSec/60))throw Error("Minuto fuera de la grabación.");
      const start=i*60,end=Math.min(r.durationSec,start+60);
      const windows=r.timeline.filter(w=>w.startSec>=start-1e-6&&w.endSec<=end+1e-6&&Math.abs(w.endSec-w.startSec-20)<1e-6);
      return {start,end,windows,aligned:windows.length===3&&windows.every((w,j)=>Math.abs(w.startSec-start-j*20)<1e-6)};
    };
    const a=range(baseline,baselineIndex),z=range(current,currentIndex),warnings=[];
    if(!current.analysisRevision||current.analysisRevision!==baseline.analysisRevision)warnings.push("Revisión DSP distinta o desconocida.");
    if(!current.analysisMode||current.analysisMode!==baseline.analysisMode)warnings.push("Motor de decodificación distinto o desconocido.");
    if(!current.sourceMode||current.sourceMode!==baseline.sourceMode)warnings.push("Origen distinto o desconocido.");
    if(current.settings.minBpm!==baseline.settings.minBpm||current.settings.maxBpm!==baseline.settings.maxBpm)warnings.push("Rango de búsqueda BPM distinto.");
    if(c.genre!==b.genre||c.slot!==b.slot)warnings.push("Género o momento del set declarado distinto.");
    const compatible=warnings.length===0;
    if(!a.aligned||!z.aligned||Math.abs(a.end-a.start-60)>1e-6||Math.abs(z.end-z.start-60)>1e-6)warnings.push("Se requieren tres ventanas completas en cada minuto para calcular diferencias.");
    const comparable=compatible&&warnings.length===0;
    const mean=(w,k)=>w.length===3&&w.every(x=>typeof x[k]==="number"&&Number.isFinite(x[k]))?w.reduce((v,x)=>v+x[k],0)/w.length:null;
    const rms=w=>w.length===3?10*Math.log10(w.reduce((v,x)=>v+Math.pow(10,x.rmsDbfs/10),0)/3):null;
    const maximum=(w,k)=>w.length===3&&w.every(x=>typeof x[k]==="number"&&Number.isFinite(x[k]))?Math.max(...w.map(x=>x[k])):null;
    const descriptors=[
      ["rms","RMS combinado","dBFS",rms,1],
      ["bass","Media proporción de graves","%",w=>mean(w,"lowBandRatio"),100],
      ["bpm","Media de BPM estimado","BPM",w=>mean(w,"bpm"),1],
      ["pulse","Media de regularidad","",w=>mean(w,"regularity"),1],
      ["peak","Máximo pico de muestra","dBFS",w=>maximum(w,"samplePeakDbfs"),1],
      ["near","Media cerca de escala","%",w=>mean(w,"nearFullScalePct"),1]
    ];
    const rows=descriptors.map(([key,label,unit,get,scale])=>{
      const x=get(a.windows),y=get(z.windows),before=x===null?null:round(x*scale,3),after=y===null?null:round(y*scale,3);
      return {key,label,unit,before,after,delta:comparable&&x!==null&&y!==null?round((y-x)*scale,3):null};
    });
    const advice={
      flow:"Escucha ambas tomas a volumen percibido equivalente. ¿La segunda conserva o cambia la tensión/groove de la forma que querías?",
      bass:"Escucha kick y línea de bajo en ambas tomas. Un cambio en proporción de graves no prueba que el relevo sea mejor.",
      rhythm:"Compara el pulso por oído. No interpretes la regularidad o el BPM estimado como prueba de fase entre decks.",
      phrasing:"Comprueba tú el primer tiempo y el cambio de frase. Las ventanas de un minuto no detectan downbeats.",
      levels:"Compara a volumen percibido equivalente y revisa el true peak original; no confundas RMS o picos remuestreados con LUFS/true peak."
    }[c.goal];
    return {revision:RETAKE_REVISION,baselineIndex,currentIndex,baselineStart:a.start,baselineEnd:a.end,currentStart:z.start,currentEnd:z.end,comparable,warnings,rows,advice,limitations:"Alineación declarada por el DJ, no reconocimiento automático. Los promedios describen el máster; no puntúan la técnica ni prueban una mejora."};
  }
  function retakeText(c){
    const lines=["NEBØA DJ Studio / Retake Lab",c.revision,"Minuto anterior "+(c.baselineIndex+1)+" ("+minuteTime(c.baselineStart)+"–"+minuteTime(c.baselineEnd)+")","Minuto actual "+(c.currentIndex+1)+" ("+minuteTime(c.currentStart)+"–"+minuteTime(c.currentEnd)+")",c.comparable?"Comparación de métricas habilitada; alineación declarada.":"Diferencias no calculadas.",...c.warnings];
    for(const r of c.rows)lines.push(r.label+": "+(r.before??"—")+" → "+(r.after??"—")+" "+r.unit+" | Δ "+(r.delta??"—"));
    lines.push(c.advice,c.limitations,"No incluye audio, nombres de pista, archivos ni notas privadas.");
    return lines.join("\n")+"\n";
  }

  const STRUCTURE_REVISION="structure-candidates-v1";
  // A 2 s grid compares adjacent, non-overlapping 4 s averages. Candidates
  // are changes in the master signal, not track boundaries or mixer events.
  function structuralChanges(frames,duration){
    const hits=[];
    for(let i=2;i+1<frames.length;i++){
      const left=frames.slice(i-2,i),right=frames.slice(i,i+2);
      if([...left,...right].some(w=>w.endSec-w.startSec<1.999))continue;
      const avg=(a,k)=>a.reduce((v,w)=>v+w[k],0)/a.length;
      const a=avg(left,"power"),b=avg(right,"power");
      if(Math.max(a,b)<1e-7)continue;
      const rmsBefore=db(Math.sqrt(a)),rmsAfter=db(Math.sqrt(b)),rmsDelta=rmsAfter-rmsBefore;
      const bassBefore=a>1e-8?Math.min(1,avg(left,"low")/a):null,bassAfter=b>1e-8?Math.min(1,avg(right,"low")/b):null;
      const bassDelta=bassBefore===null||bassAfter===null?null:100*(bassAfter-bassBefore);
      const score=Math.max(Math.abs(rmsDelta)/5,Math.abs(bassDelta??0)/24);
      if(score>=1)hits.push({second:right[0].startSec,startSec:left[0].startSec,endSec:right[1].endSec,rmsBefore:round(rmsBefore,2),rmsAfter:round(rmsAfter,2),bassBefore:bassBefore===null?null:round(bassBefore*100,1),bassAfter:bassAfter===null?null:round(bassAfter*100,1),strength:round(Math.min(4,score),2)});
    }
    // Greedy nonmaximum suppression; 12 s exclusion. Bounded by duration.
    const kept=[],occupied=new Set();
    for(const h of hits.sort((a,b)=>b.strength-a.strength||a.second-b.second)){
      const bin=Math.round(h.second/2);
      if(occupied.has(bin))continue;
      kept.push(h);for(let n=bin-5;n<=bin+5;n++)occupied.add(n);
    }
    return kept.sort((a,b)=>a.second-b.second).slice(0,7200);
  }
  // Estimate the phase of a periodic onset pattern, never a downbeat.
  // Require high concentration and agreement of the two halves.
  function pulsePhase(onsets,bpm,regularity,start,end){
    if(!Number.isFinite(bpm)||!(regularity>=.55)||onsets.length<1500||end-start<15)return null;
    const period=60/bpm,tau=2*Math.PI;
    const fold=(lo,hi)=>{
      let x=0,y=0,total=0;
      for(let i=lo;i<hi;i++){const w=Math.max(0,onsets[i]-.12),angle=tau*((i+.5)/100)/period;x+=w*Math.cos(angle);y+=w*Math.sin(angle);total+=w;}
      if(total<8)return null;
      return {angle:Math.atan2(y,x),strength:Math.hypot(x,y)/total};
    };
    const middle=Math.floor(onsets.length/2),a=fold(0,middle),b=fold(middle,onsets.length),all=fold(0,onsets.length);
    if(!a||!b||!all||Math.min(a.strength,b.strength,all.strength)<.58)return null;
    const drift=Math.abs(Math.atan2(Math.sin(a.angle-b.angle),Math.cos(a.angle-b.angle)));
    if(drift>Math.PI*.35)return null;
    const offset=((all.angle/tau)%1+1)%1*period;
    return {startSec:start,endSec:end,offsetSec:round(offset,4),bpm,concentration:round(all.strength,3)};
  }

  // The optional CLI measures original-resolution audio using FFmpeg ebur128.
  const LOUDNESS_REVISION="ffmpeg-ebur128-v1";
  function validateLoudness(v){
    if(v===undefined)return undefined;
    const valid=(x,a,b)=>typeof x==="number"&&Number.isFinite(x)&&x>=a&&x<=b;
    if(!v||v.revision!==LOUDNESS_REVISION||!valid(v.integratedLufs,-200,20)||!valid(v.rangeLu,0,200)||!valid(v.truePeakDbtp,-200,30))throw Error("Informe de sonoridad original no válido.");
    return {revision:LOUDNESS_REVISION,integratedLufs:v.integratedLufs,rangeLu:v.rangeLu,truePeakDbtp:v.truePeakDbtp};
  }
  function loudnessAdvice(v){
    if(!v)return null;
    return v.truePeakDbtp>0?"Pico verdadero superior a 0 dBTP: riesgo de recorte en conversión/reproducción. Revisa el máster y ensaya una nueva toma con margen; reducir ganancia de una copia no repara distorsión ya grabada.":v.truePeakDbtp> -1?"Pico verdadero próximo a escala máxima. Comprueba el margen exigido por tu destino y escucha los pasajes de mayor nivel.":"El pico verdadero medido conserva margen respecto a 0 dBTP. Revisa los requisitos de tu destino; no hay una sonoridad universal para un set.";
  }
  function validateStructure(v,duration){
    if(v===undefined)return undefined;
    const number=(x,a,b)=>typeof x==="number"&&Number.isFinite(x)&&x>=a&&x<=b,nullable=(x,a,b)=>x===null||number(x,a,b);
    if(!v||v.revision!==STRUCTURE_REVISION||!Array.isArray(v.changes)||v.changes.length>7200||!Array.isArray(v.phases)||v.phases.length>4320)throw Error("Estructura del informe no válida.");
    let last=-Infinity;
    const changes=v.changes.map(x=>{
      if(!x||!number(x.second,4,duration-4)||x.second%2!==0||x.second-last<12||x.startSec!==x.second-4||x.endSec!==x.second+4||!number(x.rmsBefore,-160,200)||!number(x.rmsAfter,-160,200)||!nullable(x.bassBefore,0,100)||!nullable(x.bassAfter,0,100)||!number(x.strength,1,4))throw Error("Candidato estructural no válido.");
      last=x.second;return {second:x.second,startSec:x.startSec,endSec:x.endSec,rmsBefore:x.rmsBefore,rmsAfter:x.rmsAfter,bassBefore:x.bassBefore,bassAfter:x.bassAfter,strength:x.strength};
    });
    last=-1;
    const phases=v.phases.map(x=>{
      if(!x||!number(x.startSec,0,duration)||x.startSec%20!==0||x.startSec<=last||!number(x.endSec,x.startSec+15,Math.min(x.startSec+20,duration))||!number(x.bpm,59.5,210.5)||!number(x.offsetSec,0,60/x.bpm+.0001)||!number(x.concentration,.58,1))throw Error("Fase candidata no válida.");
      last=x.startSec;return {startSec:x.startSec,endSec:x.endSec,bpm:x.bpm,offsetSec:x.offsetSec,concentration:x.concentration};
    });
    return {revision:STRUCTURE_REVISION,changes,phases};
  }

  function decodePcm16kWav(bytes){
    if(!(bytes instanceof ArrayBuffer)||bytes.byteLength<44)return null;
    const d=new DataView(bytes),str=(p,n)=>String.fromCharCode(...new Uint8Array(bytes,p,n));
    if(str(0,4)!=="RIFF"||str(8,4)!=="WAVE")return null;
    if(d.getUint32(4,true)+8!==bytes.byteLength)return null;
    let format=null,pcm=null;
    for(let i=12;i+8<=bytes.byteLength;){
      const size=d.getUint32(i+4,true),at=i+8,end=at+size;
      if(end>bytes.byteLength)return null;
      const name=str(i,4);
      if(name==="fmt "){if(size<16||format)return null;format={encoding:d.getUint16(at,true),channels:d.getUint16(at+2,true),rate:d.getUint32(at+4,true),align:d.getUint16(at+12,true),bits:d.getUint16(at+14,true)};}
      if(name==="data"){if(pcm)return null;pcm={at,size};}
      i=end+(size%2);
    }
    if(!format||!pcm||format.encoding!==1||format.rate!==RATE||![1,2].includes(format.channels)||format.bits!==16||format.align!==format.channels*2||pcm.size%format.align)return null;
    const length=pcm.size/format.align,duration=length/RATE;
    if(duration<10||duration>45*60)return null;
    const channels=Array.from({length:format.channels},()=>new Float32Array(length));
    for(let i=0;i<length;i++)for(let c=0;c<channels.length;c++)channels[c][i]=d.getInt16(pcm.at+i*format.align+c*2,true)/32768;
    return {duration,sampleRate:RATE,numberOfChannels:channels.length,getChannelData:i=>channels[i]};
  }
function localOptionsFor(r){
  const m=minuteReviews(r,r.coachContext),candidates=[];
  // Prioritize distinct measured categories and minutes; always retain manual
  // fallback. The LLM only ranks approved, evidence-linked task identifiers.
  for(const min of m){
    for(const a of min.advice.filter(a=>a.type==="measured"))candidates.push({minute:min.index+1,kind:a.kind,startSec:a.startSec,endSec:a.endSec,title:a.title,exercise:a.exercise,check:a.check,evidence:a.evidence});
  }
  candidates.sort((a,b)=>(a.kind==="level"?0:1)-(b.kind==="level"?0:1)||a.startSec-b.startSec);
  const selected=[],seen=new Set();
  for(const a of candidates){if(seen.has(a.kind))continue;selected.push(a);seen.add(a.kind);}
  for(const a of candidates){if(selected.length>=12)break;if(!selected.includes(a))selected.push(a);}
  for(const min of [m[0],m[Math.floor(m.length/2)],m.at(-1)]){
    for(const a of min.advice.filter(x=>x.type==="manual").slice(0,2)){
      if(selected.some(x=>x.title===a.title&&x.minute===min.index+1))continue;
      selected.push({minute:min.index+1,kind:"manual",startSec:min.startSec,endSec:min.endSec,title:a.title,exercise:a.exercise,check:a.check,evidence:[]});
    }
  }
  return {context:coachContext(r.coachContext||{}),sourceMode:r.sourceMode||"unknown",options:selected.map((a,i)=>({id:i+1,...a}))};
}

  class Analyzer {
    constructor(opts={}){
      this.opts=settings(opts);this.envelope=new PeakEnvelope();this.count=0;this.ssL=0;this.ssR=0;this.peak=0;this.near=0;this.lowL=0;this.lowR=0;
      this.alpha=1-Math.exp(-2*Math.PI*180/RATE);this.frameN=0;this.frameLow=0;this.frameHigh=0;this.modPower=0;this.modN=0;this.modulation=[];
      this.prevLow=0;this.prevHigh=0;this.avgLow=0;this.avgHigh=0;this.onsets=[];
      this.winN=0;this.winL=0;this.winR=0;this.winLow=0;this.winNear=0;this.winPeak=0;this.timeline=[];this.finished=false;this.structureFrames=[];this.phases=[];this.fineN=0;this.finePower=0;this.fineLow=0;
    }
    // Same-rate mono or stereo Float32Array; never writes input.
    push(left,right=left){
      if(this.finished)throw Error("Analyzer already finished");
      if(!left||!right||left.length!==right.length)throw Error("Invalid PCM channels");
      if(this.count+left.length>RATE*86400)throw Error("Maximum supported duration is 24 hours.");
      for(let i=0;i<left.length;i++){
        const l=left[i],r=right[i];
        if(!Number.isFinite(l)||!Number.isFinite(r))throw Error("Invalid non-finite PCM");
        const sl=l*l,sr=r*r,p=Math.max(Math.abs(l),Math.abs(r));
        this.envelope.push(p);this.count++;this.ssL+=sl;this.ssR+=sr;this.peak=Math.max(this.peak,p);this.winN++;
        this.winL+=sl;this.winR+=sr;this.winPeak=Math.max(this.winPeak,p);
        this.modPower+=(sl+sr)/2;this.modN++;
        if(this.modN===FRAME*5){this.modulation.push(this.modPower/this.modN);this.modPower=0;this.modN=0;}
        const near=(Math.abs(l)>=.999?1:0)+(Math.abs(r)>=.999?1:0);
        this.near+=near;this.winNear+=near;
        this.lowL+=this.alpha*(l-this.lowL);this.lowR+=this.alpha*(r-this.lowR);
        const low=(this.lowL*this.lowL+this.lowR*this.lowR)/2;
        const hl=l-this.lowL,hr=r-this.lowR,high=(hl*hl+hr*hr)/2;
        this.fineN++;this.finePower+=(sl+sr)/2;this.fineLow+=low;
        if(this.fineN===RATE*2){this.structureFrames.push({startSec:(this.count-this.fineN)/RATE,endSec:this.count/RATE,power:this.finePower/this.fineN,low:this.fineLow/this.fineN});this.fineN=0;this.finePower=0;this.fineLow=0;}
        this.winLow+=low;this.frameLow+=low;this.frameHigh+=high;this.frameN++;
        if(this.frameN===FRAME)this.flushFrame();
        if(this.winN===RATE*WINDOW)this.flushWindow();
      }
    }
    flushFrame(){
      const low=Math.sqrt(this.frameLow/this.frameN),high=Math.sqrt(this.frameHigh/this.frameN);
      this.avgLow=.98*this.avgLow+.02*low;this.avgHigh=.98*this.avgHigh+.02*high;
      const strength=.7*Math.max(0,low-this.prevLow)/(this.avgLow+.004)+.3*Math.max(0,high-this.prevHigh)/(this.avgHigh+.004);
      this.onsets.push(Math.min(8,strength));this.prevLow=low;this.prevHigh=high;
      this.frameN=0;this.frameLow=0;this.frameHigh=0;
    }
    flushWindow(){
      if(!this.winN)return;
      const n=this.winN,ms=(this.winL+this.winR)/(2*n),start=(this.count-n)/RATE;
      const result=ms>1e-8?pulse(this.onsets,this.opts,this.modulation):{bpm:null,regularity:null};
      const phase=pulsePhase(this.onsets,result.bpm,result.regularity,round(start,6),round(this.count/RATE,6));if(phase)this.phases.push(phase);
      this.timeline.push({startSec:round(start,6),endSec:round(this.count/RATE,6),rmsDbfs:round(db(Math.sqrt(ms))),
        samplePeakDbfs:round(db(this.winPeak)),lowBandRatio:ms>1e-8?round(Math.min(1,this.winLow/n/ms),3):null,
        nearFullScalePct:round(100*this.winNear/(2*n),4),...result});
      this.winN=0;this.winL=0;this.winR=0;this.winLow=0;this.winNear=0;this.winPeak=0;this.onsets=[];this.modPower=0;this.modN=0;this.modulation=[];
    }
    finish(){
      if(this.finished)throw Error("Analyzer already finished");
      if(this.count<RATE*10)throw Error("At least 10 seconds of decoded audio are required.");
      if(this.frameN)this.flushFrame();this.flushWindow();this.finished=true;
      const active=this.timeline.filter(w=>w.rmsDbfs>-70&&w.endSec-w.startSec>=10);
      const measured=active.filter(w=>w.bpm!==null);
      const energies=active.map(w=>w.rmsDbfs);
      const regular=measured.map(w=>w.regularity);
      const bpm=quantile(measured.map(w=>w.bpm),.5);
      const regularity=quantile(regular,.5);
      const findings=[];
      const add=(startSec,endSec,kind,detail,exercise)=>findings.push({startSec,endSec,kind,detail,exercise});
      for(let i=0;i<this.timeline.length;i++){
        const w=this.timeline[i],p=this.timeline[i-1];
        if(w.nearFullScalePct>.05)add(w.startSec,w.endSec,"level","Muestras remuestreadas cerca de escala máxima: "+w.nearFullScalePct+"%.","Escucha si hay distorsión; reduce la ganancia antes de la próxima grabación. Confirma los picos a resolución original y el true peak.");
        if(!p||w.endSec-w.startSec<10||p.rmsDbfs<=-70||w.rmsDbfs<=-70)continue;
        const delta=w.rmsDbfs-p.rmsDbfs;
        if(Math.abs(delta)>=4)add(p.startSec,w.endSec,"energy","Diferencia entre ventanas de 20 s: "+round(delta,1)+" dB RMS.","Escucha ese límite. Si el cambio no era intencionado, ensaya ganancia, EQ o fraseo; los breakdowns deliberados son válidos.");
        if(w.lowBandRatio!==null&&p.lowBandRatio!==null&&Math.abs(w.lowBandRatio-p.lowBandRatio)>=.23)add(p.startSec,w.endSec,"bass","La proporción de graves cambia "+round((w.lowBandRatio-p.lowBandRatio)*100,1)+" puntos porcentuales.","Comprueba de oído el intercambio de graves y solapamiento de kicks; también puede deberse al arreglo del tema.");
        if(w.bpm!==null&&p.bpm!==null&&Math.abs(w.bpm-p.bpm)>=2.5)add(p.startSec,w.endSec,"tempo","El pulso dominante estimado cambia "+p.bpm+" → "+w.bpm+" BPM.","Revisa de oído el grid y el tempo; prueba una mezcla de 16/32 compases. El medio/doble tempo o el arreglo pueden explicarlo.");
        if(p.regularity!==null&&w.regularity!==null&&p.regularity>=.45&&p.regularity-w.regularity>=.25)add(p.startSec,w.endSec,"pulse","Cae la autocorrelación del pulso "+round(p.regularity,2)+" → "+round(w.regularity,2)+".","Escucha dobles kicks, breakdowns o polirritmia intencional. Usa grabaciones separadas por deck para medir el beatmatching.");
      }
      const exercises=[];
      if(findings.some(f=>f.kind==="level"||f.kind==="energy"))exercises.push("Repite la mezcla señalada igualando volumen percibido; vuelve a grabar y compara la curva RMS.");
      if(findings.some(f=>f.kind==="bass"))exercises.push("Practica un intercambio gradual de graves en 16 o 32 compases. Escucha definición de kick y continuidad del grave.");
      if(findings.some(f=>f.kind==="tempo"||f.kind==="pulse"))exercises.push("Practica beatmatching manual con dos temas conocidos; entra al inicio de una frase y compara las señales por deck si están disponibles.");
      if(!exercises.length)exercises.push("Marca dos transiciones a mejorar. Ensaya a 16 y 32 compases, escucha a ciegas y elige la versión que encaje con tu energía.");
      return {schema:SCHEMA,analysisRateHz:RATE,analysisRevision:ANALYSIS_REVISION,windowSec:WINDOW,settings:this.opts,durationSec:round(this.count/RATE,6),
        summary:{rmsDbfs:round(db(Math.sqrt((this.ssL+this.ssR)/(2*this.count)))),
          samplePeakDbfs:round(db(this.peak)),nearFullScalePct:round(100*this.near/(2*this.count),4),
          stereoBalanceDb:round(db(Math.sqrt(this.ssL/this.count))-db(Math.sqrt(this.ssR/this.count))),
          energySpreadDb:energies.length?round(quantile(energies,.9)-quantile(energies,.1)):null,
          bpm:bpm===null?null:round(bpm,1),pulseRegularity:regularity===null?null:round(regularity,3),
          tempoCoveragePct:active.length?round(100*measured.length/active.length,1):null},
        timeline:this.timeline,...this.envelope.finish(),structure:{revision:STRUCTURE_REVISION,changes:structuralChanges(this.structureFrames,this.count/RATE),phases:this.phases},findings,exercises,limitations:["El máster mezclado no demuestra la fase entre decks, límites exactos de transición, ajustes EQ ni respuesta del público.","RMS y pico de muestra se miden tras remuestrear a 16 kHz: no son LUFS, pico a resolución original ni true peak.","El tempo se estima dentro del rango elegido; el silencio, la modulación insuficiente y la ambigüedad pueden producir resultados desconocidos.","Los avisos son hipótesis para escuchar, no una nota de calidad. Cambios deliberados de energía, textura y tempo son legítimos."]};
    }
  }
  return {Analyzer,PeakEnvelope,RATE,SCHEMA,ANALYSIS_REVISION,settings,pulse,practiceCSV,GENRES,SLOTS,GOALS,COACH_REVISION,coachContext,phraseRange,findingAdvice,buildCoachPlan,coachBrief,MAP_SCHEMA,mapTime,mapEntries,parseMapTSV,exportMap,importMap,mapRelation,mapTransition,mapCandidates,MINUTE_REVISION,minuteReviews,minuteReport,minuteTime,windowEvidence,rangeLabel,RETAKE_REVISION,retakeCompare,retakeText,STRUCTURE_REVISION,structuralChanges,pulsePhase,validateStructure,decodePcm16kWav,localOptionsFor,LOUDNESS_REVISION,validateLoudness,loudnessAdvice};
});
