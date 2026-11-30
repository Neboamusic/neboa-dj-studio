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
  class Analyzer {
    constructor(opts={}){
      this.opts=settings(opts);this.envelope=new PeakEnvelope();this.count=0;this.ssL=0;this.ssR=0;this.peak=0;this.near=0;this.lowL=0;this.lowR=0;
      this.alpha=1-Math.exp(-2*Math.PI*180/RATE);this.frameN=0;this.frameLow=0;this.frameHigh=0;this.modPower=0;this.modN=0;this.modulation=[];
      this.prevLow=0;this.prevHigh=0;this.avgLow=0;this.avgHigh=0;this.onsets=[];
      this.winN=0;this.winL=0;this.winR=0;this.winLow=0;this.winNear=0;this.winPeak=0;this.timeline=[];this.finished=false;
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
        timeline:this.timeline,...this.envelope.finish(),findings,exercises,limitations:["El máster mezclado no demuestra la fase entre decks, límites exactos de transición, ajustes EQ ni respuesta del público.","RMS y pico de muestra se miden tras remuestrear a 16 kHz: no son LUFS, pico a resolución original ni true peak.","El tempo se estima dentro del rango elegido; el silencio, la modulación insuficiente y la ambigüedad pueden producir resultados desconocidos.","Los avisos son hipótesis para escuchar, no una nota de calidad. Cambios deliberados de energía, textura y tempo son legítimos."]};
    }
  }
  return {Analyzer,PeakEnvelope,RATE,SCHEMA,ANALYSIS_REVISION,settings,pulse,practiceCSV};
});
