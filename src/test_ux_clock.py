from test_native import Host,d,peak
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from patterns import Pickup,Mapping,PRESETS,DEFAULT_LANES
assert 0 not in DEFAULT_LANES and 7 not in DEFAULT_LANES
assert len(PRESETS)==6
p=Pickup()
assert not p.accept("drum",.1,.8)
assert not p.accept("drum",.3,.8)
assert p.accept("drum",.83,.8)
assert p.accept("drum",.9,.83)
assert not p.accept("drum",.95,.1)
p.reset();assert not p.accept("drum",.2,.9)
print("SOFT_PICKUP_NO_JUMP_PASS")
events=[];m=Mapping(lambda *a:events.append(a))
m.event("DECK_A_BUTTON_IN","button",True);m.event("HOTCUE","button",True);m.event("DECK_A_BUTTON_IN","button",True)
assert events==[("lane",0),("genre",None),("lane",0)],events
m.event("SHIFT","button",True);m.event("DECK_A_BUTTON_IN","button",True)
assert events[-1]==("hit",0)
m.event("DECK_A_BUTTON_PLAY","button",True);assert events[-1][0]=="panic"
m.event("SHIFT","button",False);m.event("DECK_B_BUTTON_FX2","button",True);assert events[-1][0]=="fill"
print("FIXED_PAD_LAYOUT_AND_PANIC_PASS")
h=Host(128)
def advance():
 d.contents.run(h.h,h.block)
def until_step(step):
 for _ in range(2400):
  advance()
  if h.get("step")==step:return
 raise AssertionError(("step timeout",step,h.get("step")))
try:
 h.set(bpm=120,pattern_quantize=1,pattern_serial=1,clap_mask=0x1010,closed_hat_mask=0x4444)
 advance();assert h.get("pattern_applied")==1 and int(h.get("lanes_active"))==12
 h.set(run=1);until_step(5)
 h.set(pattern_serial=2,open_hat_mask=0x4444)
 advance();assert h.get("pattern_applied")==1
 until_step(7);assert h.get("pattern_applied")==1
 until_step(8);assert h.get("pattern_applied")==2 and int(h.get("lanes_active"))==28
 print("LAYER_CHANGE_ON_BEAT_PASS")
 until_step(9);h.set(pattern_serial=3,pattern_quantize=2,closed_hat_mask=0x6666,open_hat_mask=0)
 advance();assert h.get("pattern_applied")==2
 until_step(15);assert h.get("pattern_applied")==2
 until_step(0);assert h.get("pattern_applied")==3 and int(h.get("lanes_active"))==12
 print("GENRE_CHANGE_ON_BAR_PASS")
 until_step(2);h.set(fill_serial=1);advance();assert h.get("fill_state")==1
 until_step(15);assert h.get("fill_state")==1
 until_step(0);assert h.get("fill_state")==2
 until_step(15);assert h.get("fill_state")==2
 until_step(0);assert h.get("fill_state")==0
 print("FILL_ONE_BAR_AND_AUTO_RETURN_PASS")
 h.set(fill_serial=2);advance();assert h.get("fill_state")==1
 h.set(run=0);advance();assert h.get("fill_state")==0
 h.set(run=1);until_step(2);assert h.get("fill_state")==0
 h.set(link_required=1,link_alive=0);advance();assert h.get("fill_state")==0
 assert peak(h.process(10))<1e-6
 print("FILL_CANCEL_STOP_AND_LINK_LOSS_PASS")
finally:h.close()
print("UX_NATIVE_CLOCK_QA_PASS")
