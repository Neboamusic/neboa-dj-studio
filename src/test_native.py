import ctypes as C,json,math,time,wave
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parents[1]
ports=json.loads((root/"src/ports.json").read_text())
ix={x[0]:i for i,x in enumerate(ports)}
P=C.c_void_p
class Desc(C.Structure):pass
Inst=C.CFUNCTYPE(P,C.POINTER(Desc),C.c_double,C.c_char_p,P)
Connect=C.CFUNCTYPE(None,P,C.c_uint32,P)
Run=C.CFUNCTYPE(None,P,C.c_uint32)
Action=C.CFUNCTYPE(None,P)
Desc._fields_=[("uri",C.c_char_p),("instantiate",Inst),("connect",Connect),("activate",Action),("run",Run),("deactivate",P),("cleanup",Action),("ext",P)]
lib=C.CDLL(str(root/"lv2/neboa-hybrid.lv2/hybrid.so"))
lib.lv2_descriptor.argtypes=[C.c_uint32];lib.lv2_descriptor.restype=C.POINTER(Desc)
d=lib.lv2_descriptor(0);assert d.contents.uri==b"urn:neboa:hybrid-v3"
class Host:
 def __init__(self,block=256):
  self.block=block;self.h=d.contents.instantiate(d,48000,str(root/"lv2/neboa-hybrid.lv2").encode(),None);assert self.h
  self.buff=[]
  for i,p in enumerate(ports):
   a=np.zeros(block if p[2].endswith("audio") else 1,dtype=np.float32)
   if len(p)>3:a[0]=p[3]
   self.buff.append(a);d.contents.connect(self.h,i,a.ctypes.data)
  d.contents.activate(self.h)
 def set(self,**kwargs):
  for key,val in kwargs.items():self.buff[ix[key]][0]=val
 def get(self,key):return float(self.buff[ix[key]][0])
 def process(self,blocks=1,signal=False):
  out=[]
  for n in range(blocks):
   if signal:
    t=(np.arange(self.block)+n*self.block)/48000
    self.buff[0][:]=.25*np.sin(t*440*2*np.pi);self.buff[1][:]=.2*np.sin(t*660*2*np.pi)
   else:
    self.buff[0].fill(0);self.buff[1].fill(0)
   d.contents.run(self.h,self.block)
   out.append(np.stack([self.buff[2],self.buff[3]],1))
  return np.concatenate(out)
 def close(self):d.contents.cleanup(self.h)
def peak(x):return float(np.max(np.abs(x)))
def check(a,minimum=0):
 assert np.isfinite(a).all() and minimum<=peak(a)<=.708,peak(a)
 return round(20*math.log10(max(peak(a),1e-12)),2)
h=Host()
try:
 a=h.process(40);assert peak(a)<1e-6,peak(a)
 for j,v in enumerate([x[0][:-4] for x in ports if x[0].endswith("_hit")]):
  h.set(**{v+"_hit":1})
  a=h.process(220);db=check(a,.001);print("SYNTH_VOICE",v,db)
  h.set(panic=j+1,run=0,scene=0);h.process(2)
 for scene in range(1,9):
  h.set(scene=scene,amount=.8)
  a=h.process(100,signal=True);print("FX",scene,check(a,.001))
 h.set(scene=0,amount=0,run=1,bpm=122.2,kick_mask=0x1111,closed_hat_mask=0x4444,clap_mask=0x1010)
 a=h.process(800);print("PATTERN_PEAK",check(a,.03))
 h.set(link_required=1,link_alive=0);a=h.process(50);assert peak(a)<1e-6,peak(a)
 h.set(link_alive=1);a=h.process(50);assert peak(a)<1e-6,peak(a)
 h.set(run=0);h.process(1);h.set(run=1);a=h.process(200);assert peak(a)>.01
 print("LINK_LOSS_LATCH_AND_REARM_PASS")
 h.set(run=0,scene=0,amount=0,panic=99);a=h.process(10);assert peak(a)<1e-6
 h.set(run=1,kick_mask=65535);h.process(5);h.set(panic=100);a=h.process(20);assert peak(a)<1e-6
 h.set(run=0,scene=0);h.process(2);h.set(run=1);assert peak(h.process(100))>.001
 print("PANIC_LATCH_PASS")
 print("PANIC_SILENCE_PASS")
finally:h.close()
# Sample-clock step index: exact expected phase after 240000 frames (5 s), at each tempo.
for bpm in (122.2,140,145):
 h=Host(240)
 try:
  h.set(bpm=bpm,run=1,kick_mask=0x1111)
  a=h.process(1000)
  expected=int(math.floor(5*bpm/60*4+1e-5))%16
  assert abs(h.get("step")-expected)<=1,(bpm,h.get("step"),expected)
  print("STEP_CLOCK",bpm,h.get("step"),expected,check(a,.01))
 finally:h.close()
h=Host()
try:
 h.set(bpm=122.2,link_required=1,link_alive=1,sync_beat=3,sync_serial=1)
 h.process(1);assert 8<=h.get("step")<=9,h.get("step")
 h.set(sync_serial=2,sync_beat=3);h.process(1);assert h.get("locked")==1
 print("IDLE_PHASE_ALIGNMENT_PASS")
finally:h.close()
print("NATIVE_LV2_TESTS_PASS")
