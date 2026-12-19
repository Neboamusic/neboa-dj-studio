"""X1 MK1 indicator control through the existing caiaq ALSA mixer.
No libusb claim, permission changes or audio-device operations.
Writes run off the Qt GUI and audio processing threads.
"""
import re,subprocess,threading,queue
NAMES={
"FX1_BUTTON_PLAY":"LED FX A: ON","FX1_BUTTON_1":"LED FX A: 1","FX1_BUTTON_2":"LED FX A: 2","FX1_BUTTON_3":"LED FX A: 3",
"FX2_BUTTON_PLAY":"LED FX B: ON","FX2_BUTTON_1":"LED FX B: 1","FX2_BUTTON_2":"LED FX B: 2","FX2_BUTTON_3":"LED FX B: 3",
"DECK_A_BUTTON_FX1":"LED Deck A: FX1","DECK_A_BUTTON_FX2":"LED Deck A: FX2","HOTCUE":"LED Hotcue","DECK_A_BUTTON_BEAT_LEFT":"LED Deck A: < BEAT","DECK_A_BUTTON_BEAT_RIGHT":"LED Deck A: BEAT >","DECK_B_BUTTON_BEAT_LEFT":"LED Deck B: < BEAT","DECK_B_BUTTON_BEAT_RIGHT":"LED Deck B: BEAT >","DECK_A_BUTTON_PLAY":"LED Deck A: PLAY","DECK_B_BUTTON_PLAY":"LED Deck B: PLAY","DECK_A_BUTTON_SYNC":"LED Deck A: SYNC","DECK_B_BUTTON_SYNC":"LED Deck B: SYNC","DECK_B_BUTTON_FX2":"LED Deck B: FX2","SHIFT":"LED Shift (white)","DECK_B_BUTTON_FX1":"LED Deck B: FX1",
"DECK_A_BUTTON_IN":"LED Deck A: IN","DECK_A_BUTTON_OUT":"LED Deck A: OUT","DECK_A_BUTTON_CUE":"LED Deck A: CUE/ABS","DECK_A_BUTTON_CUP":"LED Deck A: CUP/REL",
"DECK_B_BUTTON_IN":"LED Deck B: IN","DECK_B_BUTTON_OUT":"LED Deck B: OUT","DECK_B_BUTTON_CUE":"LED Deck B: CUE/ABS","DECK_B_BUTTON_CUP":"LED Deck B: CUP/REL"
}
class NativeLEDs:
 def __init__(self):
  self.error=None;self.desired=None;self.initial={};self.current={};self.thread=None;self.stop=threading.Event();self.changed=threading.Event()
 @staticmethod
 def run(*args):
  return subprocess.check_output(["amixer","-c","TraktorKontrolX",*args],text=True,stderr=subprocess.STDOUT,timeout=.8)
 def connect(self):
  self.stop.clear();self.changed.clear();self.error=None;self.desired=None
  controls=self.run("controls")
  for key,name in NAMES.items():
   match=re.search(r"numid=(\d+),iface=HWDEP,name='"+re.escape(name)+r"'",controls)
   if not match:raise OSError("Missing X1 LED control "+name)
   i=int(match.group(1));v=re.search(r": values=(\d+)",self.run("cget","numid="+str(i)))
   if not v:raise OSError("Cannot read X1 LED "+name)
   self.initial[key]=(i,int(v.group(1)));self.current[key]=int(v.group(1))
  self.thread=threading.Thread(target=self.worker,daemon=True);self.thread.start()
 def set_leds(self,names):
  names=frozenset(names)
  if names!=self.desired:self.desired=names;self.changed.set()
 def worker(self):
  try:
   while not self.stop.is_set():
    self.changed.wait(.3);self.changed.clear()
    if self.stop.is_set():break
    desired=self.desired
    if desired is None:continue
    for name,(i,_) in self.initial.items():
     if self.stop.is_set():break
     value=127 if name in desired else 0
     if self.current[name]!=value:
      self.run("cset","numid="+str(i),str(value));self.current[name]=value
  except Exception as e:self.error=str(e)
 def close(self):
  self.stop.set();self.changed.set()
  if self.thread:self.thread.join(1)
  if self.thread and self.thread.is_alive():return
  for name,(i,old) in self.initial.items():
   if self.current.get(name)!=old:
    try:self.run("cset","numid="+str(i),str(old))
    except Exception:pass
  self.initial.clear();self.current.clear()
