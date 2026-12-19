#include <lv2/core/lv2.h>
#include "DrumKitEngine.hpp"
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <vector>
#include <new>
#include <fstream>
#include <string>
#include <stdexcept>
using flues::drumkit::DrumKitEngine;
constexpr int N=11;
enum Port { INL, INR, OUTL, OUTR, BPM, RUN, SWING, ACCENT, DRUM, SCENE, AMOUNT, DIVISION,
 SYNC_SERIAL, SYNC_BEAT, SYNC_AGE, LINK_REQUIRED, LINK_ALIVE, PANIC, STEP, LOCKED, MASK0, HIT0=MASK0+N, TUNE0=HIT0+N, PAT_SERIAL=TUNE0+10, PAT_QUANT, PAT_APPLIED, LANES_ACTIVE, FILL_SERIAL, FILL_STATE, EXTRA_MASK, EXTRA_SERIAL, EXTRA_ACTIVE, VOICE_SLOT, VOICE_SERIAL, VOICE_STATE, EXTRA_GAIN, ACID_ROOT, ACID_COLOR, COUNT };
constexpr int notes[N]={36,40,39,42,46,45,50,41,51,52,53};
static double bound(double x,double lo,double hi){return std::isfinite(x)?std::clamp(x,lo,hi):lo;}
static float limit(float x){
 if(!std::isfinite(x))return 0;
 constexpr float knee=.50f, ceiling=.7071f;
 const float a=std::abs(x);
 return a<=knee?x:std::copysign(knee+(ceiling-knee)*std::tanh((a-knee)/(ceiling-knee)),x);
}
struct Hybrid {
 double sr; DrumKitEngine drums;
 std::array<float*,COUNT> p{};
 std::array<uint32_t,N> hits{};
 std::array<double,10> tuning{{-1,-1,-1,-1,-1,-1,-1,-1,-1,-1}};
 uint32_t sync=0,panic=0,rng=0x9e3779b9,patSeen=0,patApplied=0,fillSeen=0;
 std::array<uint32_t,N> activeMasks{},pendingMasks{};
 int pendingQuant=0,fillState=0;
 int64_t fillBar=-1;
 std::array<std::vector<float>,3> voices;
 std::vector<float> loop;
 uint32_t extraSeen=0,voiceSeen=0,extraActive=0,extraPending=0;
 bool extraQueued=false,voiceQueued=false;
 int voiceSlot=0,playingVoice=0;
 double voicePos=-1,acidPhase=0,acidLP=0,acidHP=0,extraMix=0,acidMix=0,loopMix=0;
 int64_t extraBeat=-1;
 static std::vector<float> loadClip(const std::string& path){
  std::ifstream in(path,std::ios::binary|std::ios::ate);
  auto bytes=in.tellg();
  if(!in||bytes<=0||bytes>48000*4*12||bytes%4)throw std::runtime_error("invalid clip "+path);
  std::vector<float> v(size_t(bytes)/4);
  in.seekg(0);in.read(reinterpret_cast<char*>(v.data()),bytes);
  if(!in)throw std::runtime_error("clip read failed");
  for(float& x:v)x=std::isfinite(x)?std::clamp(x,-1.f,1.f):0.f;
  return v;
 }
 static float sample(const std::vector<float>& v,double pos,bool wrap){
  size_t i=size_t(pos);
  if(i>=v.size())return 0;
  size_t j=i+1<v.size()?i+1:(wrap?0:i);
  float f=float(pos-i);return v[i]+(v[j]-v[i])*f;
 }
 void clearExtras(){
  extraActive=extraPending=0;extraQueued=voiceQueued=false;voicePos=-1;
  acidPhase=acidLP=acidHP=extraMix=acidMix=loopMix=0;
 }
 double phase=0, correction=0;
 int64_t nextStep=0;
 bool wasRun=false, linkFault=false, panicLatch=false;
 int lastStep=0;
 float lastL=0,lastR=0,fadeL=0,fadeR=0;
 uint32_t fadeLeft=0;
 double smooth=0,lpL=0,lpR=0,noiseLP=0,holdL=0,holdR=0;
 int prevScene=0,holdCounter=0;
 std::vector<float> histL,histR;
 size_t wr=0,rollStart=0,rollLen=1,rollPos=0,historyValid=0,releaseStart=0,releaseLen=1,releaseFrame=0;
 bool rollValid=false,releaseValid=false; double phaseError=4.;
 explicit Hybrid(double rate,const char* bundle):sr(rate),drums(float(rate)),histL(size_t(rate*4)+1),histR(histL.size()){
  std::string path=std::string(bundle?bundle:"")+"/clips/";
  loop=loadClip(path+"loop.f32");
  for(int j=0;j<3;j++)voices[j]=loadClip(path+"voice-"+std::to_string(j+1)+".f32");
  drums.setMasterGain(.85f);drums.setMasterDrive(.08f);drums.setMasterReverb(.02f);
 }
 double val(int k,double fallback,double lo,double hi)const{return p[k]?bound(*p[k],lo,hi):fallback;}
 uint32_t integer(int k,uint32_t hi)const{return uint32_t(val(k,0,0,hi));}
 void reset(){
  drums.reset();wasRun=false;nextStep=int64_t(std::ceil(phase*4-1e-8));smooth=0;prevScene=0;
  lpL=lpR=noiseLP=holdL=holdR=0;holdCounter=0;correction=0;historyValid=0;rollValid=false;releaseValid=false;phaseError=4.;fillState=0;fillBar=-1;pendingQuant=0;clearExtras();
 }
 void process(uint32_t n){
  const double defaults[10]={.35,.4,.3,.5,.6,.35,.4,.4,.08,.0};
  for(int j=0;j<10;j++){
   const double v=val(TUNE0+j,defaults[j],0,1);
   if(v==tuning[j])continue;
   tuning[j]=v;
   switch(j){
    case 0:drums.setKickPitch(float(v));break;
    case 1:drums.setKickDecay(float(v));break;
    case 2:drums.setKickDrive(float(v));break;
    case 3:drums.setSnareTone(float(v));break;
    case 4:drums.setSnareSnap(float(v));break;
    case 5:drums.setClosedHHDecay(float(v));break;
    case 6:drums.setOpenHHDecay(float(v));break;
    case 7:drums.setTom1Decay(float(v));drums.setTom2Decay(float(v));break;
    case 8:drums.setMasterDrive(float(v));break;
    case 9:drums.setBitCrush(float(v));break;
   }
  }
  const double bpm=val(BPM,142,60,200);
  const double swing=val(SWING,0,0,.45),accent=val(ACCENT,.4,0,1),level=val(DRUM,.65,0,1);
  const int scene=int(val(SCENE,0,0,8));
  const double target=val(AMOUNT,0,0,1);
  const double div=val(DIVISION,4,1,16);
  const bool required=val(LINK_REQUIRED,0,0,1)>.5,alive=val(LINK_ALIVE,0,0,1)>.5;
  const bool requested=val(RUN,0,0,1)>.5;
  if(required&&!alive) { if(!linkFault)reset();linkFault=true; }
  else if(!requested)linkFault=false;
  bool running=requested&&!linkFault&&(!required||alive);
  auto panicNow=integer(PANIC,1000000);
  bool panicBlock=panicNow!=panic;
  if(panicBlock){panic=panicNow;reset();panicLatch=true;}
  else if(!requested&&scene==0)panicLatch=false;
  running=running&&!panicLatch;
  if(!running&&wasRun){fillState=0;fillBar=-1;} // musical stop preserves natural drum tails
  auto newSync=integer(SYNC_SERIAL,1000000);
  if(newSync!=sync){
   sync=newSync;
   const double beat=val(SYNC_BEAT,1,1,4)-1+val(SYNC_AGE,0,0,500)*bpm/60000.;
   const double targetPhase=std::floor(phase/4)*4+beat;
   double error=targetPhase-phase;
   while(error>2)error-=4;
   while(error<-2)error+=4;
   phaseError=std::abs(error);
   if(!running&&!wasRun){phase+=error;if(phase<0)phase+=4.;nextStep=int64_t(std::ceil(phase*4-1e-8));correction=0;}
   else correction=std::clamp(error,-.5,.5);
  }
  const int quant=int(val(PAT_QUANT,0,0,2));
  if(running&&!wasRun){
   // A screenless START enters on a beat, not mid-sixteenth.
   nextStep=quant?int64_t(std::ceil(phase-1e-8))*4:int64_t(std::ceil(phase*4-1e-8));
  }
  wasRun=running;
  std::array<uint32_t,N> masks{};
  for(int j=0;j<N;j++){
   masks[j]=integer(MASK0+j,65535);
   uint32_t h=integer(HIT0+j,1000000);
   if(h!=hits[j]&&!panicLatch&&!linkFault&&(!required||alive))drums.handleNoteOn(notes[j],110);
   hits[j]=h;
  }
  const auto patternSerial=integer(PAT_SERIAL,1000000);
  if(!quant){activeMasks=masks;pendingQuant=0;patSeen=patApplied=patternSerial;}
  else if(patternSerial!=patSeen){
   patSeen=patternSerial;pendingMasks=masks;pendingQuant=std::max(pendingQuant,quant);
  }
  if(!running&&pendingQuant){activeMasks=pendingMasks;patApplied=patSeen;pendingQuant=0;}
  const auto fillSerial=integer(FILL_SERIAL,1000000);
  if(fillSerial!=fillSeen){
   fillSeen=fillSerial;
   if(running&&!fillState){fillState=1;fillBar=-1;}
  }
  if(!running){fillState=0;fillBar=-1;}
  auto extraSerial=integer(EXTRA_SERIAL,1000000);
  auto voiceSerial=integer(VOICE_SERIAL,1000000);
  if(linkFault||panicLatch){clearExtras();extraSeen=extraSerial;voiceSeen=voiceSerial;}
  else {
   if(extraSerial!=extraSeen){
    extraSeen=extraSerial;extraPending=integer(EXTRA_MASK,7);extraQueued=true;
   }
   if(voiceSerial!=voiceSeen){
    voiceSeen=voiceSerial;voiceSlot=int(val(VOICE_SLOT,0,0,2));voiceQueued=true;
   }
  }
  const double extraLevel=val(EXTRA_GAIN,.65,0,1);
  const double root=val(ACID_ROOT,57,48,72);
  const double color=val(ACID_COLOR,.45,0,1);
  if(scene!=prevScene){
   fadeL=lastL;fadeR=lastR;fadeLeft=uint32_t(sr*.012);
   if(scene==3||scene==6){
    rollLen=std::clamp(size_t(sr*60/bpm/div),size_t(32),histL.size()-1);
    rollStart=(wr+histL.size()-rollLen)%histL.size();rollPos=0;rollValid=historyValid>=rollLen;
   }
   if(scene==7||scene==8){
    releaseLen=std::clamp(size_t(sr*60/bpm),size_t(32),(histL.size()-1)/3);
    releaseStart=wr;releaseFrame=0;releaseValid=historyValid>=releaseLen*2+2;
   }
   prevScene=scene;
  }
  for(uint32_t i=0;i<n;i++){
   double stepPos=phase*4;
   double boundary=double(nextStep)+((nextStep&1)?swing:0.);
   if(running&&stepPos+1e-9>=boundary){
    int step=int(nextStep&15);lastStep=step;
    if(pendingQuant&&((pendingQuant==2&&step==0)||(pendingQuant==1&&step%4==0))){
     activeMasks=pendingMasks;patApplied=patSeen;pendingQuant=0;
    }
    const int64_t bar=nextStep/16;
    if(step==0){
     if(fillState==2&&bar>fillBar){fillState=0;fillBar=-1;}
     else if(fillState==1){fillState=2;fillBar=bar;}
    }
    for(int j=0;j<N;j++){
     // One bar of extra percussion, without introducing a second kick.
     const bool fill=fillState==2&&((j==1&&(step==11||step==15))||(j==5&&(step==9||step==13))||(j==6&&step==14));
     if(!(activeMasks[j]&(1u<<step))&&!fill)continue;
     int vel=int(std::clamp(92.+(step%4==0?accent*35:0),1.,127.));
     drums.handleNoteOn(notes[j],uint8_t(vel));
    }
    ++nextStep;
   }
   if(!running)nextStep=int64_t(std::ceil(stepPos-1e-8));
   const double base=bpm/(60*sr),adj=std::clamp(correction,-base*.02,base*.02);
   phase+=base+adj;correction-=adj;
   // The extra layers follow the same sample clock, even with drums paused.
   // Commit on a beat boundary. One-shots play at original pitch and speed.
   int64_t beatNow=int64_t(std::floor(phase));
   if(beatNow!=extraBeat){
    extraBeat=beatNow;
    if(extraQueued){extraActive=extraPending&3;extraQueued=false;if(extraPending&4){voicePos=-1;voiceQueued=false;}}
    if(voiceQueued){playingVoice=voiceSlot;voicePos=0;voiceQueued=false;}
   }
   extraMix+=(extraLevel-extraMix)*std::min(1.,1./(.015*sr));
   acidMix+=((extraActive&1?1.:0.)-acidMix)*std::min(1.,1./(.008*sr));
   loopMix+=((extraActive&2?1.:0.)-loopMix)*std::min(1.,1./(.008*sr));
   float extra=0;
   if(!linkFault&&!panicLatch){
    if(voicePos>=0){
     auto& voice=voices[playingVoice];
     if(voicePos>=voice.size())voicePos=-1;
     else{double env=std::min({1.,voicePos/240.,(voice.size()-voicePos)/480.});
      extra+=.50f*sample(voice,voicePos,false)*float(env);voicePos+=48000./sr;}
    }
    if(loopMix>.0001){
     double bar=phase/4.-std::floor(phase/4.);
     extra+=float(loopMix)*.9f*sample(loop,bar*loop.size(),true);
    }
    if(acidMix>.0001){
     constexpr int pattern[16]={0,0,12,0,0,7,0,12,0,0,3,0,7,0,12,0};
     constexpr uint16_t notes=0xd6b5;
     int k=int64_t(std::floor(phase*4))&15;
     double fstep=phase*4-std::floor(phase*4);
     double freq=440.*std::exp2((root+pattern[k]-69.)/12.);
     double dt=std::min(.2,freq/sr);
     acidPhase+=dt;acidPhase-=std::floor(acidPhase);
     double saw=2*acidPhase-1;
     if(acidPhase<dt){double x=acidPhase/dt;saw-=x+x-x*x-1;}
     else if(acidPhase>1-dt){double x=(acidPhase-1)/dt;saw-=x*x+x+x+1;}
     double env=(notes&(1u<<k))?std::min(1.,fstep/.025)*std::exp(-fstep*3.5)*std::min(1.,(1.-fstep)/.1):0.;
     double cutoff=450.+color*2100.+env*1900.;
     acidLP+=std::min(.85,6.28318530718*cutoff/sr)*(saw-acidLP);
     acidHP+=std::min(.85,6.28318530718*150./sr)*(acidLP-acidHP);
     extra+=float(acidMix*env*.29*std::tanh(2.2*(acidLP-acidHP)));
    }
   }
   auto f=drums.processStereo();
   float l=p[INL]?p[INL][i]:0,r=p[INR]?p[INR][i]:0;
   if(!std::isfinite(l))l=0;
   if(!std::isfinite(r))r=0;
   if(!linkFault&&!panicLatch){l+=float(level)*f.left+float(extraMix)*extra;r+=float(level)*f.right+float(extraMix)*extra;}
   const bool frozen=(scene==3||scene==6)&&rollValid&&((wr+histL.size()-rollStart)%histL.size())<rollLen;
   if(!frozen){histL[wr]=l;histR[wr]=r;}
   historyValid=std::min(historyValid+1,histL.size());
   smooth+=(target-smooth)*std::min(1.,1./(.015*sr));
   const float mix=float(smooth);
   float fl=l,fr=r;
   if(scene==1){ // bounded filtered noise riser, independent of input
    rng^=rng<<13;rng^=rng>>17;rng^=rng<<5;
    const double noise=double(rng)/2147483648.-1.;
    noiseLP+=.08*(noise-noiseLP);
    const float h=float(noise-noiseLP)*.22f*mix;
    fl=l+h;fr=r+h;
   } else if(scene==2){ // crush / decimate
    int hold=1+int(mix*24);
    if(++holdCounter>=hold){holdCounter=0;double q=std::pow(2.,11.-7.*mix);holdL=std::round(l*q)/q;holdR=std::round(r*q)/q;}
    fl=l*(1-mix)+float(holdL)*mix;fr=r*(1-mix)+float(holdR)*mix;
   } else if(scene==3||scene==6){ // beat roll / reverse roll
    // freeze a prior beat segment; keep history ring writing outside the frozen loop
    const size_t k=(rollStart+(scene==6?rollLen-1-rollPos:rollPos))%histL.size();
    if(rollValid){fl=l*(1-mix)+histL[k]*mix;fr=r*(1-mix)+histR[k]*mix;}
    rollPos=(rollPos+1)%rollLen;
   } else if(scene==4){ // high-pass sweep
    double a=std::min(.8,2*3.141592653589793*(60+3500*mix)/sr);
    lpL+=a*(l-lpL);lpR+=a*(r-lpR);
    fl=l-float(lpL)*mix;fr=r-float(lpR)*mix;
   } else if((scene==7||scene==8)&&releaseValid&&releaseFrame<releaseLen){
    double t=double(releaseFrame)/releaseLen;
    double back=scene==7?double(releaseLen)*(.5-t+.5*t*t):double(releaseLen)*(t+t*t);
    double index=double(releaseStart)+double(histL.size())-1-back;
    size_t i0=size_t(index)%histL.size(),i1=(i0+1)%histL.size();
    float frac=float(index-std::floor(index));
    float wetL=histL[i0]+(histL[i1]-histL[i0])*frac,wetR=histR[i0]+(histR[i1]-histR[i0])*frac;
    float blend=mix*float(std::min({1.,t*24.,(1.-t)*8.}));
    fl=l*(1-blend)+wetL*blend;fr=r*(1-blend)+wetR*blend;
    ++releaseFrame;
   } else if(scene==5){ // spiral-style modulated delay (not proprietary algorithm)
    double mod=.5+.5*std::sin(phase*3.141592653589793/2);
    size_t delay=std::clamp(size_t(sr*(.035+.32*mod)),size_t(1),histL.size()-1);
    size_t k=(wr+histL.size()-delay)%histL.size();
    if(historyValid>delay){fl=l*(1-.35f*mix)+histL[k]*.65f*mix;fr=r*(1-.35f*mix)+histR[k]*.65f*mix;}
   }
   wr=(wr+1)%histL.size();
   if(fadeLeft){
    float a=1.f-float(fadeLeft)/std::max(1.f,float(sr*.012));
    fl=fadeL*(1-a)+fl*a;fr=fadeR*(1-a)+fr*a;--fadeLeft;
   }
   if(linkFault||panicLatch){fl=p[INL]?p[INL][i]:0;fr=p[INR]?p[INR][i]:0;fadeLeft=0;}
   lastL=fl;lastR=fr;
   if(p[OUTL])p[OUTL][i]=limit(fl);
   if(p[OUTR])p[OUTR][i]=limit(fr);
  }
  if(p[STEP])*p[STEP]=float(running?lastStep:(int64_t(std::floor(phase*4))&15));
  if(p[LOCKED])*p[LOCKED]=linkFault?0.f:(required&&alive&&phaseError<.06?1.f:0.f);
  if(p[PAT_APPLIED])*p[PAT_APPLIED]=float(patApplied);
  if(p[LANES_ACTIVE]){
   uint32_t bits=0;for(int j=0;j<N;j++)if(activeMasks[j])bits|=1u<<j;
   *p[LANES_ACTIVE]=float(bits);
  }
  if(p[FILL_STATE])*p[FILL_STATE]=float(fillState);
  if(p[EXTRA_ACTIVE])*p[EXTRA_ACTIVE]=float(extraActive);
  if(p[VOICE_STATE])*p[VOICE_STATE]=float(voiceQueued?1:(voicePos>=0?2:0));
 }
};
static LV2_Handle instantiate(const LV2_Descriptor*,double rate,const char* bundle,const LV2_Feature*const*){
 if(rate<32000||rate>192000)return nullptr;
 try{return new Hybrid(rate,bundle);}catch(...){return nullptr;}
}
static void connect(LV2_Handle h,uint32_t port,void*data){if(port<COUNT)static_cast<Hybrid*>(h)->p[port]=static_cast<float*>(data);}
static void activate(LV2_Handle h){static_cast<Hybrid*>(h)->reset();}
static void run(LV2_Handle h,uint32_t n){static_cast<Hybrid*>(h)->process(n);}
static void cleanup(LV2_Handle h){delete static_cast<Hybrid*>(h);}
static const LV2_Descriptor descriptor={"urn:neboa:hybrid-v3",instantiate,connect,activate,run,nullptr,cleanup,nullptr};
extern "C" LV2_SYMBOL_EXPORT const LV2_Descriptor* lv2_descriptor(uint32_t i){return i?nullptr:&descriptor;}
