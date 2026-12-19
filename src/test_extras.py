from test_native import Host,d,peak,check
import numpy as np
h=Host(128)
def advance():
 d.contents.run(h.h,h.block)
def until(fn,blocks=1800):
 for _ in range(blocks):
  advance()
  if fn():return
 raise AssertionError("timed out")
try:
 h.set(bpm=126,extra_gain=.65)
 h.process(20)
 h.set(extra_mask=1,extra_serial=1)
 advance();assert h.get("extra_active")==0
 until(lambda:h.get("extra_active")==1)
 a=h.process(400);print("ACID_PEAK_DBFS",check(a,.012))
 h.set(extra_mask=2,extra_serial=2);until(lambda:h.get("extra_active")==2)
 a=h.process(900);print("LOOP_PEAK_DBFS",check(a,.006))
 h.set(extra_mask=4,extra_serial=3);until(lambda:h.get("extra_active")==0)
 h.process(30)
 for slot in range(3):
  h.set(voice_slot=slot,voice_serial=slot+1);advance()
  assert h.get("voice_state")==1
  until(lambda:h.get("voice_state")==2)
  a=h.process(800);print("VOICE",slot+1,"PEAK_DBFS",check(a,.01))
  assert h.get("voice_state")==0
 h.set(extra_mask=3,extra_serial=4)
 until(lambda:h.get("extra_active")==3)
 h.set(voice_slot=1,voice_serial=4)
 until(lambda:h.get("voice_state")==2)
 h.set(link_required=1,link_alive=0);a=h.process(10)
 assert peak(a)<1e-6 and h.get("extra_active")==0 and h.get("voice_state")==0
 h.set(link_alive=1);a=h.process(500)
 assert peak(a)<1e-6 and h.get("extra_active")==0
 print("EXTRAS_LINK_LOSS_NO_AUTO_RESUME_PASS")
 h.set(extra_mask=3,extra_serial=5);until(lambda:h.get("extra_active")==3)
 h.set(panic=1);a=h.process(10)
 assert peak(a)<1e-6 and h.get("extra_active")==0
 print("EXTRAS_PANIC_PASS")
finally:h.close()
print("NATIVE_EXTRA_LAYERS_QA_PASS")
