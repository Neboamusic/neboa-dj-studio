import os,sys,time,subprocess
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from PyQt6.QtWidgets import QApplication
from rack import Rack,jack,NAME,QA
from station import Window
assert QA
app=QApplication([]);r=Rack();w=None
def wait_until(fn,timeout=4):
 end=time.monotonic()+timeout
 while time.monotonic()<end:
  app.processEvents()
  if fn():return
  time.sleep(.005)
 raise AssertionError("timeout")
def wait(sec):
 end=time.monotonic()+sec
 while time.monotonic()<end:app.processEvents();time.sleep(.005)
def press(key):w.mapping.event(key,"button",True)
def shifted(key):
 w.mapping.event("SHIFT","button",True);press(key);w.mapping.event("SHIFT","button",False)
def safe():
 g=jack("jack_lsp","-c").splitlines()
 assert all(i+1==len(g) or not g[i+1].startswith(" ") for i,line in enumerate(g) if line.startswith(NAME+":"))
try:
 w=Window(r);w.show();wait(.5);safe()
 w.set_tempo(126)
 press("HOTCUE");wait_until(lambda:w.applied_bank==3)
 f=r.record_start();assert f
 shifted("DECK_A_BUTTON_FX1")
 wait_until(lambda:r.get(0,"voice_state")==2)
 wait_until(lambda:r.get(0,"voice_state")==0)
 print("PHYSICAL_MAPPING_VOICE_PASS",flush=True)
 shifted("DECK_A_BUTTON_FX2");wait_until(lambda:int(r.get(0,"extra_active"))==1)
 shifted("DECK_B_BUTTON_FX1");wait_until(lambda:int(r.get(0,"extra_active"))==3)
 wait(.7);assert not w.running
 print("INDEPENDENT_ACID_AND_LOOP_PASS",flush=True)
 press("DECK_A_BUTTON_PLAY");wait_until(lambda:w.running)
 wait(2)
 shifted("DECK_B_BUTTON_FX2");wait_until(lambda:int(r.get(0,"extra_active"))==0)
 assert w.running
 print("EXTRAS_STOP_LEAVES_DRUMS_PASS",flush=True)
 shifted("DECK_A_BUTTON_FX2");wait_until(lambda:int(r.get(0,"extra_active"))==1)
 shifted("DECK_A_BUTTON_FX1");wait_until(lambda:r.get(0,"voice_state")==2)
 w.grab().save(str(Path(__file__).resolve().parents[1]/"evidence/v32/live-interface.png"))
 r.record_stop();print("CAPTURE",f,flush=True)
 shifted("DECK_A_BUTTON_PLAY")
 wait_until(lambda:int(r.get(0,"extra_active"))==0 and r.get(0,"voice_state")==0 and int(r.get(0,"lanes_active"))==0)
 safe();assert not w.running
 print("PANIC_ALL_LAYERS_PASS",flush=True)
finally:
 if w:w.close();app.processEvents()
 r.close()
