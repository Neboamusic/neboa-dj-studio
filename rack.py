"""Isolated native hybrid rack. Never auto-connect hardware. No root."""
import pathlib,sys,os,time,subprocess,signal
sys.path.insert(0,"/usr/share/carla")
from carla_backend import *
BASE=pathlib.Path(__file__).resolve().parent
NAME="NEBOA_HYBRID_V3"
QA=os.getenv("NEBOA_QA")=="1"
PATHS=str(BASE/"lv2")+":/usr/lib/lv2:/usr/local/lib/lv2"
os.environ["LV2_PATH"]=PATHS
CHAIN=[("Hybrid","urn:neboa:hybrid-v3"),("EQ","http://distrho.sf.net/plugins/3BandEQ"),("Delay L","urn:zamaudio:ZamDelay"),("Delay R","urn:zamaudio:ZamDelay"),("Space","urn:zamaudio:ZamVerb"),("Chopper","https://www.jahnichen.de/plugins/lv2/BChoppr"),("Limiter","urn:zamaudio:ZaMaximX2")]
def jack(*a):return subprocess.check_output(["pw-jack",*a],text=True).strip()
class Rack:
 def __init__(self):
  self.h=CarlaHostDLL(os.environ.get("NEBOA_CARLA_LIB","/usr/lib/carla/libcarla_standalone2.so"),True)
  self.groups={};self.ports={};self.params={};self.routes=[];self.armed=False;self.external=False;self.rec=None
  for k,v,s in [(ENGINE_OPTION_PROCESS_MODE,ENGINE_PROCESS_MODE_PATCHBAY,""),(ENGINE_OPTION_OSC_ENABLED,0,""),(ENGINE_OPTION_TRANSPORT_MODE,ENGINE_TRANSPORT_MODE_INTERNAL,""),(ENGINE_OPTION_PATH_BINARIES,0,"/usr/lib/carla"),(ENGINE_OPTION_PATH_RESOURCES,0,"/usr/share/carla/resources"),(ENGINE_OPTION_PLUGIN_PATH,PLUGIN_LV2,PATHS)]:
   self.h.set_engine_option(k,v,s)
  self.h.set_engine_callback(self.callback)
  assert self.h.engine_init("JACK",NAME),self.h.get_last_error()
  try:
   for i,(name,uri) in enumerate(CHAIN):
    assert self.h.add_plugin(BINARY_NATIVE,PLUGIN_LV2,"",name,uri,0,None,0),(name,self.h.get_last_error())
    self.h.set_active(i,True)
    self.params[i]={self.h.get_parameter_info(i,j)["symbol"]:j for j in range(self.h.get_parameter_count(i))}
   self.set(1,"master",0)
   for i in (2,3):
    self.set(i,"time",210);self.set(i,"feedb",.2);self.set(i,"drywet",0);self.set(i,"gain",0)
   self.set(4,"wetdry",0)
   self.set(5,"bypass",1);self.set(5,"dry_wet",.9);self.set(5,"number_steps",4);self.set(5,"sequences_per_bar",4)
   for s in range(1,17):self.set(5,f"level_{s:02d}",1.0 if s%2 else 0.0)
   self.set(6,"ceil",-6.5);self.set(6,"thresh",-3);self.set(6,"rel",50)
   self.h.transport_bpm(142);self.h.transport_play()
   self.h.patchbay_refresh(False)
   for _ in range(10):self.h.engine_idle();time.sleep(.02)
   print("PATCHBAY_PORTS",sorted(self.ports),flush=True)
   for a,ap,b,bp in [
    ("Audio Input","Left","Hybrid","In L"),("Audio Input","Right","Hybrid","In R"),
    ("Hybrid","Out L","EQ","Audio Input 1"),("Hybrid","Out R","EQ","Audio Input 2"),
    ("EQ","Audio Output 1","Delay L","Audio Input 1"),("EQ","Audio Output 2","Delay R","Audio Input 1"),
    ("Delay L","Audio Output 1","Space","Audio Input 1"),("Delay R","Audio Output 1","Space","Audio Input 2"),
    ("Space","Audio Output 1","Chopper","Audio Input 1"),("Space","Audio Output 2","Chopper","Audio Input 2"),
    ("Chopper","Audio Output 1","Limiter","Audio Input 1"),("Chopper","Audio Output 2","Limiter","Audio Input 2"),
    ("Limiter","Audio Output 1","Audio Output","Left"),("Limiter","Audio Output 2","Audio Output","Right")]:
    ga,pa=self.ports[a,ap];gb,pb=self.ports[b,bp]
    assert self.h.patchbay_connect(False,ga,pa,gb,pb),self.h.get_last_error()
  except BaseException:self.close();raise
 def callback(self,p,a,i,v1,v2,v3,vf,vs):
  name=vs.decode(errors="replace") if vs else ""
  if a==ENGINE_CALLBACK_PATCHBAY_CLIENT_ADDED:self.groups[i]=name
  elif a==ENGINE_CALLBACK_PATCHBAY_PORT_ADDED and i in self.groups:self.ports[self.groups[i],name]=(i,v1)
 def set(self,i,symbol,value):
  j=self.params[i][symbol];r=self.h.get_parameter_ranges(i,j)
  assert r["min"]-1e-6<=value<=r["max"]+1e-6,(i,symbol,value,r)
  self.h.set_parameter_value(i,j,float(value))
 def get(self,i,symbol):return self.h.get_current_parameter_value(i,self.params[i][symbol])
 def hset(self,k,v):self.set(0,k,v)
 def link(self,a,b):jack("jack_connect",a,b);self.routes.append((a,b))
 def disarm(self):
  for a,b in reversed(self.routes):
   subprocess.run(["pw-jack","jack_disconnect",a,b],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  self.routes.clear();self.armed=False;self.external=False
 def arm(self,external=False):
  if QA:raise RuntimeError("QA refuses all physical routes")
  self.disarm()
  graph=jack("jack_lsp","-c").splitlines()
  for i,line in enumerate(graph):
   if line in ("Analog Stereo Channel B:playback_FL","Analog Stereo Channel B:playback_FR") and i+1<len(graph) and graph[i+1].startswith(" "):
    raise RuntimeError("Audio8 B already has a source; stop V2 first")
  ports=set(jack("jack_lsp").splitlines())
  links=[(NAME+":audio-out1","Analog Stereo Channel B:playback_FL"),(NAME+":audio-out2","Analog Stereo Channel B:playback_FR")]
  if external:links=[("Analog Stereo Channel A:capture_FL",NAME+":audio-in1"),("Analog Stereo Channel A:capture_FR",NAME+":audio-in2")]+links
  if not all(a in ports and b in ports for a,b in links):raise RuntimeError("Audio8 A/B ports missing")
  try:
   for a,b in links:self.link(a,b)
   self.armed=True;self.external=bool(external)
  except BaseException:self.disarm();raise
 def record_start(self):
  if self.rec and self.rec.poll() is None:return
  (BASE/"recordings").mkdir(exist_ok=True)
  out=BASE/"recordings"/("HYBRID-"+time.strftime("%Y%m%d-%H%M%S")+".wav")
  self.rec=subprocess.Popen(["pw-jack","jack_capture","--no-stdin","--silent","--disable-console","-b","24","-c","2","-p",NAME+":audio-out1","-p",NAME+":audio-out2",str(out)],stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  return out
 def record_stop(self):
  if self.rec and self.rec.poll() is None:
   self.rec.send_signal(signal.SIGINT)
   try:self.rec.wait(timeout=4)
   except subprocess.TimeoutExpired:self.rec.terminate();self.rec.wait(timeout=3)
  self.rec=None
 def close(self):
  self.record_stop();self.disarm();self.h.engine_close()
