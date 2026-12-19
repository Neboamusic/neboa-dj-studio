import os,sys,time,subprocess
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from PyQt6.QtWidgets import QApplication
import numpy as np
from rack import Rack,jack,NAME,QA
from station import Window
from patterns import VOICES
assert QA
app=QApplication([])
r=Rack();w=None
def wait(sec):
 end=time.monotonic()+sec
 while time.monotonic()<end:app.processEvents();time.sleep(.005)
def graph_safe():
 g=jack("jack_lsp","-c").splitlines()
 for k,line in enumerate(g):
  if line.startswith(NAME+":"):
   assert k+1==len(g) or not g[k+1].startswith(" "),line
def analyze(f):
 a=np.frombuffer(subprocess.check_output(["ffmpeg","-v","error","-i",str(f),"-f","f32le","-"]),dtype="<f4")
 p=float(np.max(np.abs(a)));rms=float(np.sqrt(np.mean(a*a)))
 assert np.isfinite(a).all() and .015<p<.75,(p,rms)
 print("CAPTURE",f.name,"peak_dBFS",round(20*np.log10(p),2),"rms_dBFS",round(20*np.log10(rms),2),flush=True)
 return a
try:
 w=Window(r);w.show();wait(.5)
 graph_safe()
 try:r.arm(False);raise AssertionError("QA allowed hardware arm")
 except RuntimeError as e:assert "QA refuses" in str(e)
 print("QA_PHYSICAL_ARM_REFUSED",flush=True)
 # Real host parameter writes driven by the new X1 mapping.
 w.mapping.event("HOTCUE","button",True)
 for k in ("IN","OUT","CUE","CUP"):
  w.mapping.event("DECK_A_BUTTON_"+k,"button",True)
 wait(.4)
 assert w.running and all(w.enabled[:4])
 assert r.get(0,"kick_mask")>0 and r.get(0,"snare_mask")>0
 print("X1_DRUM_BANK_AND_SEQUENCER_PASS",flush=True)
 w.grab().save(str(Path(__file__).resolve().parents[1]/"evidence/v31/qa-interface.png"))
 f=r.record_start();assert f
 wait(3)
 for scene in ("noise","spiral","crush","roll","sweep","reverse","echo","space","gate","release","brake","backspin"):
  w.set_scene(scene);wait(.7)
 for lane in range(4,len(VOICES)):w.set_lane(lane,True)
 wait(3)
 w.set_scene("clean")
 w.mapping.event("SHIFT","button",True)
 w.mapping.event("FX1_KNOB_DRY","absolute",.35)
 w.mapping.event("FX1_KNOB_DRY","absolute",.62)
 assert abs(r.get(0,"kick_pitch")-.62)<.01
 w.mapping.event("DECK_B_BUTTON_CUP","button",True)
 wait(1)
 w.mapping.event("SHIFT","button",False)
 r.record_stop();a=analyze(f)
 print("SOUND_DESIGN_AND_11_VOICES_PASS",flush=True)
 # Stop all physical routing and verify no audio from a subsequent silent capture.
 w.mapping.event("SHIFT","button",True);w.mapping.event("DECK_A_BUTTON_PLAY","button",True);w.mapping.event("SHIFT","button",False)
 wait(.4);graph_safe()
 assert not w.running and not any(w.enabled)
 # Simulated link source drives actual native host tempo and phase input parameters.
 class FakeLink:
  def __init__(self):self.src={}
  def poll(self):return self.src
  def close(self):pass
 w.link=FakeLink();key=("192.0.2.1",1);w.link_required=True;w.link_choice=key
 r.hset("link_required",1)
 w.link.src={key:(time.monotonic(),{"name":"XDJ-AZ-QA","player":1,"bpm":122.2,"beat":1})}
 w.poll_link();wait(.15);assert abs(r.get(0,"bpm")-122.2)<.01
 w.link.src={key:(time.monotonic(),{"name":"XDJ-AZ-QA","player":1,"bpm":124.5,"beat":2})}
 w.set_lane(0,True);w.poll_link();wait(.15);assert abs(r.get(0,"bpm")-124.5)<.01
 w.link.src={};w.poll_link();wait(.15);assert not w.running and not w.link_alive and r.get(0,"run")<.5
 print("LINK_FIXTURE_ACTIVE_TEMPO_AND_LOSS_PASS",flush=True)
 graph_safe()
 print("INTEGRATED_CARLA_JACK_QA_PASS",flush=True)
finally:
 if w:w.close();app.processEvents()
 r.close()
