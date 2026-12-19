"""Original rhythmic templates; no third-party sample audio."""
VOICES=("kick","snare","clap","closed_hat","open_hat","low_tom","high_tom","crash","metal","cowbell","clave")
LABELS=("KICK","SNARE","CLAP","CLOSED HAT","OPEN HAT","LOW TOM","HIGH TOM","CRASH","METAL","COWBELL","CLAVE")
def mask(*steps):return sum(1<<int(i) for i in set(steps))
# Ordered by genre and energy. Kick is never enabled by loading a groove.
PRESETS={
 "TECHNO / HYPNOTIC":(mask(0,4,8,12),mask(12),mask(4,12),mask(2,6,10,14),mask(2,10),mask(7,15),mask(11),mask(0),mask(3,10),mask(6,14),mask(5,13)),
 "TECHNO / PEAK":(mask(0,4,8,12),mask(4,12),mask(4,12),mask(2,3,6,10,11,14,15),mask(2,6,10,14),mask(7,15),mask(11,15),mask(0),mask(1,5,9,13),mask(7,14),mask(5,10)),
 "TECHNO / INDUSTRIAL":(mask(0,4,8,12),mask(4,11,12),mask(6,14),mask(2,3,6,10,14,15),mask(2,10),mask(3,7,14),mask(11,15),mask(0),mask(1,5,9,13),mask(7,14),mask(5,10)),
 "TECH HOUSE / GROOVE":(mask(0,4,8,12),mask(12),mask(4,12),mask(2,5,6,9,10,14,15),mask(2,10,14),mask(7,15),mask(3,11),mask(0),mask(10),mask(5,13),mask(3,11)),
 "TECH HOUSE / SHUFFLE":(mask(0,4,8,12),mask(4,12),mask(4,12),mask(1,2,5,6,9,10,13,14),mask(2,6,10,14),mask(3,7,11,15),mask(5,13),mask(0),mask(10),mask(6,14),mask(3,11)),
 "TECH HOUSE / MINIMAL":(mask(0,4,8,12),mask(12),mask(4,12),mask(2,6,9,14),mask(6,14),mask(7,15),mask(11),mask(0),mask(10),mask(5,13),mask(3,11))
}
DEFAULT_LANES=(2,3,4,5)
# Soft pickup: a physical knob has no effect until it crosses the stored value.
class Pickup:
 def __init__(self):self.previous={};self.sent={};self.engaged=set()
 def reset(self):
  self.previous.clear();self.sent.clear();self.engaged.clear()
 def accept(self,key,value,target):
  value=max(0.,min(1.,float(value)));target=max(0.,min(1.,float(target)))
  prev=self.previous.get(key);self.previous[key]=value
  if key in self.engaged and abs(target-self.sent.get(key,target))>.045:
   self.engaged.discard(key);prev=None
  if key not in self.engaged:
   if abs(value-target)>.035 and not(prev is not None and (prev-target)*(value-target)<=0):return False
   self.engaged.add(key)
  self.sent[key]=value
  return True
class Mapping:
 """Physical X1 controls for V3. No libusb rebind; native input + LEDs."""
 def __init__(self,emit):self.emit=emit;self.shift=False;self.hotcue=False
 def event(self,name,kind,value):
  e=self.emit
  if kind=="button":
   if name=="SHIFT":self.shift=bool(value);e("pickup_reset",None);return
   if name=="HOTCUE":
    if value:e("genre",None)
    return
   if name in ("DECK_A_BUTTON_LOOP","DECK_B_BUTTON_LOOP"):
    e("hold_scene",("roll" if name.startswith("DECK_A") else "reverse",bool(value)));return
   if not value:return
   if self.shift and name.endswith("_BUTTON_PLAY"):e("panic",True);return
   if self.shift and name in ("DECK_A_BUTTON_FX1","DECK_A_BUTTON_FX2","DECK_B_BUTTON_FX1","DECK_B_BUTTON_FX2"):
    action={"DECK_A_BUTTON_FX1":"voice","DECK_A_BUTTON_FX2":"acid","DECK_B_BUTTON_FX1":"clip","DECK_B_BUTTON_FX2":"extra_stop"}[name]
    e(action,1);return
   if name.endswith("_BUTTON_SYNC"):e("sync",self.shift);return
   if self.shift and name in ("FX2_BUTTON_1","FX2_BUTTON_2"):
    e("scene","brake" if name.endswith("_1") else "backspin");return
   if name.startswith("DECK_") and name.endswith(("_IN","_OUT","_CUE","_CUP")):
    row=("IN","OUT","CUE","CUP").index(name.rsplit("_",1)[1])+(4 if name.startswith("DECK_B") else 0)
    e("hit" if self.shift else "lane",row);return
   table={
    "FX1_BUTTON_PLAY":("scene","clean"),"FX1_BUTTON_1":("scene","echo"),"FX1_BUTTON_2":("scene","noise"),"FX1_BUTTON_3":("scene","spiral"),
    "FX2_BUTTON_PLAY":("scene","breakdown"),"FX2_BUTTON_1":("scene","roll"),"FX2_BUTTON_2":("scene","crush"),"FX2_BUTTON_3":("scene","release"),
    "DECK_A_BUTTON_BROWSE":("tap",1),"DECK_B_BUTTON_BROWSE":("pattern_delta",1),
    "DECK_A_BUTTON_FX1":("scene","echo"),"DECK_A_BUTTON_FX2":("scene","space"),"DECK_B_BUTTON_FX1":("scene","gate"),"DECK_B_BUTTON_FX2":("fill",1),
    "DECK_A_BUTTON_IN":("division",2),"DECK_A_BUTTON_OUT":("division",4),"DECK_A_BUTTON_BEAT_LEFT":("division",1),"DECK_A_BUTTON_BEAT_RIGHT":("division",8),
    "DECK_A_BUTTON_CUE":("scene","clean"),"DECK_A_BUTTON_CUP":("tap",1),
    "DECK_B_BUTTON_IN":("division",2),"DECK_B_BUTTON_OUT":("division",4),"DECK_B_BUTTON_BEAT_LEFT":("division",8),"DECK_B_BUTTON_BEAT_RIGHT":("division",16),
    "DECK_B_BUTTON_CUE":("scene","release"),"DECK_B_BUTTON_CUP":("scene","sweep"),
    "DECK_A_BUTTON_PLAY":("play",1),"DECK_B_BUTTON_PLAY":("play",1)}
   if name in table:
    action,arg=table[name];e("toggle_scene" if action=="scene" else action,arg)
  elif kind=="absolute":
   if self.shift:
    tune={"FX1_KNOB_DRY":"kick_pitch","FX1_KNOB_1":"kick_decay","FX1_KNOB_2":"kick_drive","FX1_KNOB_3":"master_drive","FX2_KNOB_DRY":"snare_tone","FX2_KNOB_1":"snare_snap","FX2_KNOB_2":"closed_hat_decay","FX2_KNOB_3":"open_hat_decay"}
    if name in tune:e("tune",(tune[name],value));return
   keys={"FX1_KNOB_DRY":"intensity","FX1_KNOB_1":"feedback","FX1_KNOB_2":"space","FX1_KNOB_3":"low","FX2_KNOB_DRY":"swing","FX2_KNOB_1":"mid","FX2_KNOB_2":"high","FX2_KNOB_3":"drum_level"}
   if name in keys:e(keys[name],value)
  elif kind=="relative":
   if self.shift and name=="DECK_B_ENCODER_BROWSE":e("voice_delta",value);return
   keys={"DECK_A_ENCODER_BROWSE":"tempo_delta","DECK_A_ENCODER_LOOP":"division_delta","DECK_B_ENCODER_BROWSE":"pattern_delta","DECK_B_ENCODER_LOOP":"division_delta"}
   if name in keys:e(keys[name],value)
