import os,sys,time,subprocess
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from PyQt6.QtWidgets import QApplication
from rack import Rack,jack,NAME,QA
from station import Window
from patterns import DEFAULT_LANES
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
def safe():
 g=jack("jack_lsp","-c").splitlines()
 assert all(i+1==len(g) or not g[i+1].startswith(" ") for i,line in enumerate(g) if line.startswith(NAME+":"))
try:
 w=Window(r);w.show();wait_until(lambda:r.get(0,"pattern_applied")==w.pattern_serial)
 assert w.stack.currentIndex()==0 and not any(w.enabled)
 safe()
 w.grab().save(str(Path(__file__).resolve().parents[1]/"evidence/v31/ready-interface.png"))
 w.set_tempo(126)
 press("HOTCUE");wait_until(lambda:w.applied_bank==3)
 assert w.sliders["swing"].value()==17
 press("DECK_A_BUTTON_PLAY")
 wait_until(lambda:r.get(0,"pattern_applied")==w.pattern_serial)
 assert w.running and tuple(i for i,v in enumerate(w.enabled) if v)==DEFAULT_LANES
 assert int(r.get(0,"lanes_active"))&1==0
 f=r.record_start();assert f
 wait(2)
 assert not w.enabled[0]
 print("ONE_PRESS_TECH_HOUSE_WITHOUT_KICK_PASS",flush=True)
 press("DECK_B_BUTTON_FX2");wait_until(lambda:r.get(0,"fill_state")==1)
 wait_until(lambda:r.get(0,"fill_state")==2)
 wait_until(lambda:r.get(0,"fill_state")==0)
 print("ONE_TOUCH_FILL_PASS",flush=True)
 press("HOTCUE");wait_until(lambda:w.applied_bank==0)
 assert w.sliders["swing"].value()==0 and not w.enabled[0]
 assert w.bpm==126
 print("GENRE_SWITCH_NO_TEMPO_OR_KICK_CHANGE_PASS",flush=True)
 press("DECK_A_BUTTON_IN");wait_until(lambda:int(r.get(0,"lanes_active"))&1)
 press("DECK_A_BUTTON_IN");wait_until(lambda:not int(r.get(0,"lanes_active"))&1)
 print("FIXED_PAD_KICK_TOGGLE_PASS",flush=True)
 press("DECK_A_BUTTON_PLAY");assert not w.running and any(w.enabled)
 press("DECK_A_BUTTON_PLAY");assert w.running
 print("MUSICAL_PAUSE_RESUME_PASS",flush=True)
 w.mapping.event("FX2_KNOB_3","absolute",.1);assert w.sliders["drum_level"].value()==80
 w.mapping.event("FX2_KNOB_3","absolute",.8)
 w.mapping.event("FX2_KNOB_3","absolute",.6);assert w.sliders["drum_level"].value()==60
 print("LIVE_KNOB_PICKUP_PASS",flush=True)
 w.grab().save(str(Path(__file__).resolve().parents[1]/"evidence/v31/live-interface.png"))
 r.record_stop()
 w.mapping.event("SHIFT","button",True);press("DECK_A_BUTTON_PLAY");w.mapping.event("SHIFT","button",False)
 wait_until(lambda:int(r.get(0,"lanes_active"))==0)
 assert not w.running and not any(w.enabled)
 safe()
 print("LIVE_PANIC_PASS",flush=True)
 print("UX_INTEGRATED_PASS",flush=True)
finally:
 if w:w.close();app.processEvents()
 r.close()
