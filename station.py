#!/usr/bin/env python3
"""NEBOA HYBRID V3: isolated Flues synthesis, native clock, Carla FX."""
import os,sys,time,math,subprocess,json
from pathlib import Path
from PyQt6.QtWidgets import QApplication,QWidget,QLabel,QPushButton,QSlider,QVBoxLayout,QHBoxLayout,QGridLayout,QComboBox,QMessageBox,QInputDialog,QProgressBar,QDialog,QStackedWidget
from PyQt6.QtCore import Qt,QTimer
from rack import Rack,NAME,QA
from patterns import Mapping,Pickup,PRESETS,VOICES,LABELS,DEFAULT_LANES
from pro_link import Listener
from x1_native import X1
from x1_led_native import NativeLEDs
SCENES={"clean":0,"echo":0,"space":0,"noise":1,"crush":2,"roll":3,"sweep":4,"spiral":5,"reverse":6,"gate":0,"breakdown":4,"release":0,"brake":7,"backspin":8}
class Window(QWidget):
 def __init__(self,r):
  super().__init__();self.r=r;self.bpm=142.;self.div=4;self.scene="clean";self.intensity=.35;self.running=False
  self.tuning={"kick_pitch":.35,"kick_decay":.4,"kick_drive":.3,"snare_tone":.5,"snare_snap":.6,"closed_hat_decay":.35,"open_hat_decay":.4,"tom_decay":.4,"master_drive":.08,"drum_crush":0.}
  self.bank=0;self.applied_bank=0;self.pattern_serial=0;self.fill_serial=0;self.extra_serial=0;self.voice_serial=0;self.extra_mask=0;self.pending_swing=None;self.pickup=Pickup();self.pickup_hint=None;self.ux_state=None;self.masks=list(next(iter(PRESETS.values())));self.enabled=[False]*len(VOICES);self.hits=[0]*len(VOICES)
  self.panic_serial=0;self.sync_serial=0;self.link=Listener();self.link_choice=None;self.link_required=False;self.link_alive=False;self.last_beat=None
  self.taps=[];self.release_at=None;self.held_scene=None;self.leds=None;self.x1=None;self.x1_ok=False;self.retry=0;self.route_ok=False
  self.setWindowTitle("NEBOA / HYBRID V3.2 - "+("QA" if QA else "PERFORMANCE"));self.resize(1210,790)
  self.setStyleSheet("QWidget{background:#12161a;color:#e3e7e9;font-size:13px} QLabel{padding:3px} QPushButton{padding:5px;border:1px solid #465761;background:#263039} QPushButton:checked{background:#237368;color:white;border:1px solid #71cfc3} QPushButton:disabled{color:#65717b} QComboBox{background:#263039;padding:5px} QSlider::groove:horizontal{height:5px;background:#35444d} QSlider::handle:horizontal{background:#7bd0c4;width:15px;margin:-5px 0} QProgressBar{border:1px solid #465761;text-align:center} QProgressBar::chunk{background:#70cfc0}")
  root=QVBoxLayout(self)
  header=QHBoxLayout();title=QLabel("NEBOA / HYBRID 909  |  LIVE");title.setStyleSheet("font-size:27px;font-weight:bold;color:#82dfcd")
  header.addWidget(title);header.addStretch();self.status=QLabel("SAFE | OUTPUT DISCONNECTED");header.addWidget(self.status);root.addLayout(header)
  row=QHBoxLayout();self.clock=QLabel("142.0 BPM | LOCAL");self.clock.setStyleSheet("font-size:20px;font-weight:bold");row.addWidget(self.clock)
  self.sync_button=QPushButton("PRO DJ LINK");self.sync_button.clicked.connect(lambda:self.sync(False));row.addWidget(self.sync_button)
  self.local_button=QPushButton("LOCAL / TAP");self.local_button.clicked.connect(self.local);row.addWidget(self.local_button)
  self.tap_button=QPushButton("TAP");self.tap_button.clicked.connect(self.tap);row.addWidget(self.tap_button)
  self.meter=QProgressBar();self.meter.setRange(0,60);self.meter.setValue(0);self.meter.setFormat("OUT peak -- dBFS");row.addWidget(self.meter,1);root.addLayout(row)
  body=QHBoxLayout();left=QVBoxLayout();right=QVBoxLayout();root.addLayout(body)
  body.addLayout(left,1);body.addLayout(right,2)
  l=QLabel("01  /  SCENE FX");l.setStyleSheet("font-size:17px;font-weight:bold;color:#82dfcd");left.addWidget(l)
  self.scene_buttons={}
  grid=QGridLayout()
  for i,key in enumerate(SCENES):
   b=QPushButton(key.upper());b.setCheckable(True);b.clicked.connect(lambda _,k=key:self.set_scene(k));self.scene_buttons[key]=b;grid.addWidget(b,i//3,i%3)
  left.addLayout(grid)
  self.sliders={}
  for key,caption,lo,hi,val in [("intensity","Intensity",0,100,35),("feedback","Feedback",0,45,20),("space","Space",0,65,0),("low","LOW dB",-24,0,0),("mid","MID dB",-24,0,0),("high","HIGH dB",-24,0,0),("swing","Swing %",0,45,0),("accent","Accent %",0,100,40),("drum_level","Drums %",0,100,80)]:
   line=QHBoxLayout();lab=QLabel(caption);lab.setMinimumWidth(96);line.addWidget(lab);s=QSlider(Qt.Orientation.Horizontal);s.setRange(lo,hi);s.setValue(val);v=QLabel(str(val));v.setMinimumWidth(30);line.addWidget(s);line.addWidget(v)
   s.valueChanged.connect(lambda value,k=key,vv=v:(vv.setText(str(value)),self.slider_action(k,value)));left.addLayout(line);self.sliders[key]=s
  self.div_label=QLabel("ROLL / DELAY 1/4");left.addWidget(self.div_label)
  row=QHBoxLayout()
  for v in (1,2,4,8,16):
   b=QPushButton("1/"+str(v));b.clicked.connect(lambda _,k=v:self.set_div(k));row.addWidget(b)
  left.addLayout(row);left.addStretch()
  l=QLabel("02  /  LIVE GROOVE");l.setStyleSheet("font-size:17px;font-weight:bold;color:#82dfcd");right.addWidget(l)
  row=QHBoxLayout();self.genre_buttons=[]
  for i,name in enumerate(("TECHNO","TECH HOUSE")):
   b=QPushButton(name);b.setCheckable(True);b.setMinimumHeight(44);b.setStyleSheet("font-size:19px;font-weight:bold");b.clicked.connect(lambda _,j=i:self.select_genre(j));row.addWidget(b);self.genre_buttons.append(b)
  right.addLayout(row)
  row=QHBoxLayout();self.pattern=QComboBox();self.pattern.addItems(PRESETS);self.pattern.currentIndexChanged.connect(self.load_pattern);row.addWidget(self.pattern,1)
  self.play_button=QPushButton("PLAY / PAUSA");self.play_button.setCheckable(True);self.play_button.clicked.connect(self.set_run);row.addWidget(self.play_button)
  tune=QPushButton("SOUND DESIGN");tune.clicked.connect(self.sound_design);row.addWidget(tune)
  self.record_button=QPushButton("REC WAV");self.record_button.setCheckable(True);self.record_button.clicked.connect(self.record);row.addWidget(self.record_button);right.addLayout(row)
  self.queue_label=QLabel("GROOVE LISTO | BOMBO OFF");self.queue_label.setWordWrap(True);right.addWidget(self.queue_label)
  extra=QHBoxLayout();self.extra_buttons={}
  for k,caption in (("voice","VOZ"),("acid","ACID"),("clip","LOOP"),("extra_stop","STOP EXTRAS")):
   b=QPushButton(caption);b.setMinimumHeight(36);b.setCheckable(k!="extra_stop")
   b.clicked.connect(lambda _,key=k:self.action(key,1));extra.addWidget(b);self.extra_buttons[k]=b
  right.addLayout(extra)
  row=QHBoxLayout();self.voice_select=QComboBox()
  self.voice_select.addItems([json.loads((Path(__file__).resolve().parent/"assets/slots.json").read_text())[f"voice-{i}"]["label"] for i in range(1,4)]);row.addWidget(self.voice_select,2)
  self.acid_key=QComboBox()
  self.acid_key.addItems(("A3","A#3","B3","C4","C#4","D4","D#4","E4","F4","F#4","G4","G#4"))
  self.acid_key.currentIndexChanged.connect(lambda i:self.r.hset("acid_root",57+i));row.addWidget(QLabel("ACID"));row.addWidget(self.acid_key)
  self.extra_level=QSlider(Qt.Orientation.Horizontal);self.extra_level.setRange(0,100);self.extra_level.setValue(65)
  self.extra_level.valueChanged.connect(lambda v:self.r.hset("extra_gain",v/100));row.addWidget(QLabel("EXTRAS"));row.addWidget(self.extra_level,1);right.addLayout(row)
  row=QHBoxLayout();self.fill_button=QPushButton("FILL / 1 COMPAS");self.fill_button.clicked.connect(self.fill);row.addWidget(self.fill_button)
  self.edit_button=QPushButton("EDITOR 16 PASOS");self.edit_button.setCheckable(True);row.addWidget(self.edit_button);right.addLayout(row)
  self.stack=QStackedWidget();quick=QWidget();editor=QWidget();self.stack.addWidget(quick);self.stack.addWidget(editor);right.addWidget(self.stack,1)
  self.edit_button.toggled.connect(lambda on:self.stack.setCurrentIndex(int(on)))
  q=QGridLayout(quick);q.setSpacing(8);self.quick_buttons={}
  q.addWidget(QLabel("X1 / IZQUIERDA"),0,0);q.addWidget(QLabel("X1 / DERECHA"),0,1)
  for i in range(8):
   key=("IN","OUT","CUE","CUP")[i%4];b=QPushButton(key+"   "+LABELS[i]);b.setMinimumHeight(58);b.setCheckable(True)
   b.setStyleSheet("font-size:16px;font-weight:bold");b.clicked.connect(lambda _,j=i:self.set_lane(j,not self.enabled[j]));q.addWidget(b,1+i%4,i//4);self.quick_buttons[i]=b
  hint=QLabel("PLAY inicia las capas seleccionadas. Si no hay ninguna, activa un groove sin bombo. SHIFT + pad: golpe individual.");hint.setWordWrap(True);q.addWidget(hint,5,0,1,2)
  grid=QGridLayout(editor);grid.setSpacing(3);self.steps=[];self.lane_buttons=[];self.step_labels=[]
  for j in range(16):
   lab=QLabel(str(j+1));lab.setAlignment(Qt.AlignmentFlag.AlignCenter);grid.addWidget(lab,0,j+2);self.step_labels.append(lab)
  for i,(name,caption) in enumerate(zip(VOICES,LABELS)):
   lane=QPushButton(caption);lane.setCheckable(True);lane.clicked.connect(lambda on,j=i:self.set_lane(j,on));grid.addWidget(lane,i+1,0);self.lane_buttons.append(lane)
   hit=QPushButton("HIT");hit.clicked.connect(lambda _,j=i:self.hit(j));grid.addWidget(hit,i+1,1)
   buttons=[]
   for j in range(16):
    b=QPushButton("");b.setCheckable(True);b.setFixedSize(24,25);b.clicked.connect(lambda on,a=i,c=j:self.edit(a,c,on));grid.addWidget(b,i+1,j+2);buttons.append(b)
   self.steps.append(buttons)
  hint=QLabel("HOTCUE: genero | SHIFT + pad: golpe | FX2 derecho: fill | SYNC: LINK | SHIFT + PLAY: STOP");hint.setWordWrap(True);right.addWidget(hint)
  self.x1_label=QLabel("X1: QA (no hardware)" if QA else "X1: waiting");right.addWidget(self.x1_label)
  footer=QHBoxLayout()
  self.arm_button=QPushButton("ARM PADS B / CH4");self.arm_button.clicked.connect(lambda:self.arm(False));footer.addWidget(self.arm_button)
  self.master_button=QPushButton("ARM A > B / INDEPENDENT OUT");self.master_button.clicked.connect(lambda:self.arm(True));footer.addWidget(self.master_button)
  self.stop_button=QPushButton("STOP / MUTE");self.stop_button.setStyleSheet("background:#8c3438;color:white;font-weight:bold;padding:10px");self.stop_button.clicked.connect(self.stop);footer.addWidget(self.stop_button);root.addLayout(footer)
  if QA:self.arm_button.setEnabled(False);self.master_button.setEnabled(False);self.sync_button.setEnabled(False)
  self.mapping=Mapping(self.action);self.load_pattern(0);self.set_div(4);self.set_scene("clean");self.slider_action("drum_level",80)
  if not QA:self.connect_x1()
  self.timer=QTimer(self);self.timer.timeout.connect(self.tick);self.timer.start(20)
 def tune(self,key,value):
  self.tuning[key]=max(0.,min(1.,float(value)));self.r.hset(key,self.tuning[key])
 def sound_design(self):
  d=QDialog(self);d.setWindowTitle("909 SOUND DESIGN");d.resize(460,380);layout=QVBoxLayout(d)
  for key,val in self.tuning.items():
   row=QHBoxLayout();label=QLabel(key.replace("_"," ").upper());label.setMinimumWidth(140);row.addWidget(label)
   slider=QSlider(Qt.Orientation.Horizontal);slider.setRange(0,100);slider.setValue(round(val*100))
   slider.valueChanged.connect(lambda value,k=key:self.tune(k,value/100));row.addWidget(slider);layout.addLayout(row)
  b=QPushButton("CLOSE");b.clicked.connect(d.accept);layout.addWidget(b);d.exec()
 def slider_action(self,k,v):
  if k=="intensity":self.intensity=v/100;self.apply_intensity()
  elif k=="feedback":
   for i in (2,3):self.r.set(i,"feedb",v/100)
  elif k=="space":self.r.set(4,"wetdry",v)
  elif k in ("low","mid","high"):self.r.set(1,k,v)
  elif k=="swing":self.r.hset("swing",v/100)
  elif k=="accent":self.r.hset("accent",v/100)
  elif k=="drum_level":self.r.hset("drum_level",v/100)
 def set_tempo(self,bpm):
  self.bpm=max(100,min(180,round(float(bpm),1)));self.r.hset("bpm",self.bpm);self.r.h.transport_bpm(self.bpm)
  self.set_div(self.div)
 def set_div(self,n):
  self.div=n;self.r.hset("division",n)
  for i in (2,3):self.r.set(i,"time",max(40,min(850,60000/self.bpm/n)))
  if hasattr(self,"div_label"):self.div_label.setText("ROLL / DELAY 1/"+str(n))
 def apply_intensity(self):
  self.r.hset("amount",self.intensity if SCENES[self.scene] else 0)
  if self.scene=="echo":
   for i in (2,3):self.r.set(i,"drywet",self.intensity*.65)
  elif self.scene=="space":self.r.set(4,"wetdry",self.intensity*65)
  elif self.scene=="gate":self.r.set(5,"dry_wet",self.intensity)
 def set_scene(self,key):
  if key not in SCENES:return
  self.scene=key;self.release_at=None
  for k,b in self.scene_buttons.items():b.setChecked(k==key)
  self.r.hset("scene",SCENES[key])
  for i in (2,3):self.r.set(i,"drywet",0);self.r.set(i,"feedb",self.sliders["feedback"].value()/100)
  self.r.set(4,"wetdry",0);self.r.set(5,"bypass",1)
  if key=="gate":self.r.set(5,"bypass",0)
  elif key=="breakdown":
   self.r.set(4,"wetdry",35);self.r.set(5,"bypass",0)
  elif key in ("brake","backspin"):
   self.release_at=time.monotonic()
  elif key=="release":
   self.release_at=time.monotonic()
   for i in (2,3):self.r.set(i,"drywet",.55);self.r.set(i,"feedb",.35)
  self.apply_intensity()
 def select_genre(self,genre):
  self.pattern.setCurrentIndex(3*genre+(self.bank%3 if self.bank//3==genre else 0))
  for i,b in enumerate(self.genre_buttons):b.setChecked(i==self.applied_bank//3)
 def commit_pattern(self,quant=1):
  # All masks are written before the serial commit; the native clock applies a
  # complete snapshot at the next beat or bar. Never write hardware routes here.
  for i,v in enumerate(VOICES):self.r.hset(v+"_mask",self.masks[i] if self.enabled[i] else 0)
  self.r.hset("pattern_quantize",quant)
  self.pattern_serial=(self.pattern_serial+1)%1000000;self.r.hset("pattern_serial",self.pattern_serial)
 def load_pattern(self,i):
  if i<0:return
  self.bank=i;self.masks=list(PRESETS[list(PRESETS)[i]])
  for lane in range(len(VOICES)):
   for j,b in enumerate(self.steps[lane]):b.setChecked(bool(self.masks[lane]&(1<<j)))
  self.pending_swing=(0,0,3,17,24,10)[i]
  self.pickup.reset();self.commit_pattern(2)
 def edit(self,lane,j,on):
  if on:self.masks[lane]|=1<<j
  else:self.masks[lane]&=~(1<<j)
  self.commit_pattern(1)
 def set_lane(self,lane,on):
  self.enabled[lane]=bool(on);self.lane_buttons[lane].setChecked(bool(on))
  if lane in self.quick_buttons:self.quick_buttons[lane].setChecked(bool(on))
  self.commit_pattern(1)
  if on and not self.running:self.set_run(True)
 def hit(self,lane):
  if self.link_required and not self.link_alive:return
  self.hits[lane]=(self.hits[lane]+1)%1000000;self.r.hset(VOICES[lane]+"_hit",self.hits[lane])
 def fill(self):
  if not self.running or (self.link_required and not self.link_alive):return
  if self.r.get(0,"fill_state")>.5:return
  self.fill_serial=(self.fill_serial+1)%1000000;self.r.hset("fill_serial",self.fill_serial)
 def set_run(self,on):
  self.running=bool(on and (not self.link_required or self.link_alive))
  if self.running and not any(self.enabled):
   for lane in DEFAULT_LANES:
    self.enabled[lane]=True;self.lane_buttons[lane].setChecked(True);self.quick_buttons[lane].setChecked(True)
   self.commit_pattern(1)
  self.play_button.setChecked(self.running);self.r.hset("run",int(self.running))
  if not self.running:self.set_scene("clean")
 def extra_commit(self,stop_voice=False):
  self.r.hset("extra_mask",self.extra_mask|(4 if stop_voice else 0))
  self.extra_serial=(self.extra_serial+1)%1000000;self.r.hset("extra_serial",self.extra_serial)
 def extra_action(self,key):
  if key=="extra_stop":
   self.extra_mask=0;self.extra_commit(True);return
  if self.link_required and not self.link_alive:return
  if key=="voice":
   self.voice_serial=(self.voice_serial+1)%1000000
   self.r.hset("voice_slot",self.voice_select.currentIndex());self.r.hset("voice_serial",self.voice_serial)
  else:
   self.extra_mask^=1 if key=="acid" else 2
   self.extra_commit()
 def panic(self):
  self.extra_mask=0;self.extra_commit(True)
  self.set_run(False);self.set_scene("clean");self.panic_serial=(self.panic_serial+1)%1000000;self.r.hset("panic",self.panic_serial)
  for j in range(len(VOICES)):
   self.enabled[j]=False;self.lane_buttons[j].setChecked(False)
   if j in self.quick_buttons:self.quick_buttons[j].setChecked(False)
  self.commit_pattern(1)
 def stop(self):
  self.panic();self.r.disarm();self.r.record_stop();self.record_button.setChecked(False);self.status.setText("SAFE | OUTPUT DISCONNECTED")
 def arm(self,external):
  if QA:return
  msg=("Audio 8 IN A from independent LINE source; OUT B to independent sound system. Never feed XDJ MASTER/BOOTH back to a LINE channel on that same XDJ." if external else "Audio 8 OUT B to XDJ-AZ CH4 LINE only. No inputs. Fader and master down.")
  if QMessageBox.question(self,"Physical route",msg+" Arm?")!=QMessageBox.StandardButton.Yes:return
  try:
   self.panic();self.r.arm(external);self.status.setText("ARMED | A > B INDEPENDENT" if external else "ARMED | DRUMS > OUT B / CH4")
  except Exception as e:self.stop();QMessageBox.warning(self,"Routing refused",str(e))
 def record(self,on):
  if on:self.r.record_start()
  else:self.r.record_stop()
 def tap(self):
  if self.link_required:return
  now=time.monotonic()
  if self.taps and now-self.taps[-1]>1.2:self.taps=[]
  self.taps=(self.taps+[now])[-5:]
  if len(self.taps)>=3:self.set_tempo(60*(len(self.taps)-1)/(self.taps[-1]-self.taps[0]))
 def local(self):
  self.panic();self.link.close();self.link_choice=None;self.link_required=False;self.link_alive=False;self.last_beat=None;self.r.hset("link_required",0);self.r.hset("link_alive",0)
 def sync(self,shift=False,interactive=False):
  if QA:return
  if shift:self.local();return
  try:self.link.start(os.environ.get("NEBOA_LINK_IFACE","eno2"))
  except OSError as e:self.clock.setText("LINK unavailable: "+str(e));return
  sources=self.link.poll()
  if not sources:self.link_choice=None;self.link_required=True;self.r.hset("link_required",1);self.r.hset("link_alive",0);self.link_alive=False;self.panic();self.clock.setText("LINK | waiting for deck");return
  keys=list(sources)
  keys=sorted(keys,key=lambda k:(k[1],k[0]))
  if len(keys)==1:choice=keys[0]
  elif self.link_choice in keys:choice=keys[(keys.index(self.link_choice)+1)%len(keys)]
  else:choice=keys[0]
  if self.link_choice!=choice or not self.link_required:self.panic()
  self.link_choice=choice;self.link_required=True;self.link_alive=True;self.last_beat=None
  self.r.hset("link_required",1);self.r.hset("link_alive",1)
  self.poll_link()
 def poll_link(self):
  if not self.link_required:return
  sources=self.link.poll()
  if self.link_choice is None and sources:self.link_choice=sorted(sources,key=lambda k:(k[1],k[0]))[0]
  if self.link_choice not in sources:
   if self.link_alive:self.panic()
   self.link_alive=False;self.r.hset("link_alive",0);self.clock.setText("LINK LOST / WAITING | DRUMS STOPPED");return
  self.link_alive=True;self.r.hset("link_alive",1)
  received,beat=sources[self.link_choice]
  if received!=self.last_beat:
   self.last_beat=received;self.set_tempo(beat["bpm"]);self.sync_serial=(self.sync_serial+1)%1000000
   self.r.hset("sync_beat",beat["beat"]);self.r.hset("sync_age",min(500,(time.monotonic()-received)*1000));self.r.hset("sync_serial",self.sync_serial)
  self.clock.setText(f'{self.bpm:.1f} BPM | {beat["name"]} D{beat["player"]} | '+("PHASE EST." if self.r.get(0,"locked")>.5 else "RX / ALIGN"))
 def connect_x1(self):
  if QA:return
  self.x1=X1(self.mapping.event);self.x1_ok=self.x1.connect()
  if self.x1_ok:
   try:self.leds=NativeLEDs();self.leds.connect()
   except Exception:self.leds=None
   self.pickup.reset();self.x1_label.setText("X1 conectado | HOTCUE = genero")
 def action(self,k,v):
  if k=="panic":self.stop()
  elif k=="scene":self.set_scene(v)
  elif k=="toggle_scene":self.set_scene("clean" if self.scene==v and v not in ("release","brake","backspin") else v)
  elif k=="hold_scene":
   name,on=v
   if on:self.held_scene=self.scene;self.set_scene(name)
   elif self.held_scene:self.set_scene(self.held_scene);self.held_scene=None
  elif k=="sync":self.sync(v)
  elif k=="genre":self.select_genre(1-self.bank//3)
  elif k=="pickup_reset":self.pickup.reset();self.pickup_hint=None
  elif k=="fill":self.fill()
  elif k in ("voice","acid","clip","extra_stop"):self.extra_action(k)
  elif k=="voice_delta":self.voice_select.setCurrentIndex((self.voice_select.currentIndex()+v)%self.voice_select.count())
  elif k=="lane":self.set_lane(v,not self.enabled[v])
  elif k=="hit":self.hit(v)
  elif k=="tune":
   key,value=v
   if self.pickup.accept("tune:"+key,value,self.tuning[key]):self.pickup_hint=None;self.tune(key,value)
   else:self.show_pickup(key,value,self.tuning[key])
  elif k=="play":self.set_run(not self.running)
  elif k=="tap":self.tap()
  elif k=="tempo_delta" and not self.link_required:self.set_tempo(self.bpm+v)
  elif k=="pattern_delta":self.pattern.setCurrentIndex(3*(self.bank//3)+(self.bank%3+v)%3)
  elif k=="division":self.set_div(v)
  elif k=="division_delta":
   opts=(1,2,4,8,16);self.set_div(opts[(opts.index(self.div)+v)%len(opts)])
  elif k in self.sliders:
   lo=self.sliders[k].minimum();hi=self.sliders[k].maximum();target=(self.sliders[k].value()-lo)/(hi-lo)
   if self.pickup.accept(k,v,target):self.pickup_hint=None;self.sliders[k].setValue(round(lo+(hi-lo)*v))
   else:self.show_pickup(k,v,target)
 def show_pickup(self,key,value,target):
  left=("intensity","feedback","space","low","kick_pitch","kick_decay","kick_drive","master_drive")
  side="A" if key in left else "B"
  direction="RIGHT" if value<target else "LEFT"
  self.pickup_hint=(side,direction,time.monotonic()+1.4)
 def update_leds(self):
  if not self.leds:return
  if self.leds.error:self.leds.close();self.leds=None;return
  names=[]
  scene={"clean":"FX1_BUTTON_PLAY","echo":"FX1_BUTTON_1","noise":"FX1_BUTTON_2","spiral":"FX1_BUTTON_3","breakdown":"FX2_BUTTON_PLAY","roll":"FX2_BUTTON_1","crush":"FX2_BUTTON_2","release":"FX2_BUTTON_3","brake":"FX2_BUTTON_1","backspin":"FX2_BUTTON_2"}.get(self.scene)
  if scene:names.append(scene)
  if self.applied_bank//3:names.append("HOTCUE")
  if self.running:names.extend(("DECK_A_BUTTON_PLAY","DECK_B_BUTTON_PLAY"))
  if self.link_required and self.link_alive:names.extend(("DECK_A_BUTTON_SYNC","DECK_B_BUTTON_SYNC"))
  if self.r.get(0,"fill_state")>.5:names.append("DECK_B_BUTTON_FX2")
  if self.mapping.shift:
   active=int(self.r.get(0,"extra_active"))
   if self.r.get(0,"voice_state")>.5:names.append("DECK_A_BUTTON_FX1")
   if active&1:names.append("DECK_A_BUTTON_FX2")
   if active&2:names.append("DECK_B_BUTTON_FX1")
  if self.mapping.shift:names.append("SHIFT")
  if self.scene=="gate":names.append("DECK_B_BUTTON_FX1")
  active=int(self.r.get(0,"lanes_active"))
  for i,k in enumerate(("IN","OUT","CUE","CUP")):
   if active&(1<<i):names.append("DECK_A_BUTTON_"+k)
   if active&(1<<(i+4)):names.append("DECK_B_BUTTON_"+k)
  if self.pickup_hint and time.monotonic()<self.pickup_hint[2]:
   side,direction,_=self.pickup_hint;names.append("DECK_"+side+"_BUTTON_BEAT_"+direction)
  self.leds.set_leds(names)
 def update_ux(self):
  applied=int(self.r.get(0,"pattern_applied"));active=int(self.r.get(0,"lanes_active"));fill=int(self.r.get(0,"fill_state"))
  if applied==self.pattern_serial:
   self.applied_bank=self.bank
   if self.pending_swing is not None:
    self.sliders["swing"].setValue(self.pending_swing);self.pending_swing=None
  extras=int(self.r.get(0,"extra_active"));voice=int(self.r.get(0,"voice_state"))
  for k,bit in (("acid",1),("clip",2)):
   self.extra_buttons[k].setChecked(bool(extras&bit))
   self.extra_buttons[k].setText(("LOOP" if k=="clip" else k.upper())+(" | COLA" if bool(extras&bit)!=bool(self.extra_mask&bit) else " | ON" if extras&bit else ""))
  self.extra_buttons["voice"].setChecked(voice>0)
  self.extra_buttons["voice"].setText("VOZ EN COLA" if voice==1 else "VOZ ACTIVA" if voice==2 else "VOZ")
  state=(applied,active,fill,self.pattern_serial,self.bank,self.applied_bank,self.running,tuple(self.enabled))
  if state==self.ux_state:return
  self.ux_state=state
  for i,b in enumerate(self.genre_buttons):b.setChecked(i==self.applied_bank//3)
  for i,b in self.quick_buttons.items():
   key=("IN","OUT","CUE","CUP")[i%4]
   actual=bool(active&(1<<i));pending=actual!=self.enabled[i]
   b.setText(key+"   "+LABELS[i]+("  |  COLA" if pending else "  |  ON" if actual else ""))
   b.setChecked(actual)
  queue="CAMBIO AL PROXIMO COMPAS / PULSO" if applied!=self.pattern_serial else "GROOVE LISTO"
  self.queue_label.setText(queue+" | "+("BOMBO ON" if active&1 else "BOMBO OFF")+
    (" | FILL EN COLA" if fill==1 else " | FILL ACTIVO" if fill==2 else ""))
  self.fill_button.setText("FILL EN COLA" if fill==1 else "FILL ACTIVO" if fill==2 else "FILL / 1 COMPAS")
 def tick(self):
  self.r.h.engine_idle();self.update_ux()
  if self.link_required:self.poll_link()
  else:self.clock.setText(f"{self.bpm:.1f} BPM | LOCAL")
  if self.release_at is not None:
   a=(time.monotonic()-self.release_at)/(60/self.bpm)
   if a>=1:self.set_scene("clean")
   elif self.scene=="release":
    for i in (2,3):self.r.set(i,"drywet",.55*(1-a));self.r.set(i,"feedb",.35*(1-a))
  step=int(self.r.get(0,"step"))%16
  for i,b in enumerate(self.step_labels):b.setStyleSheet("background:#386b61;color:white" if i==step else "")
  peak=max(self.r.h.get_output_peak_value(6,True),self.r.h.get_output_peak_value(6,False),1e-6);db=20*math.log10(peak)
  self.meter.setValue(max(0,min(60,round(db+60))));self.meter.setFormat(f"OUT peak {db:.1f} dBFS")
  if not QA:
   if self.x1_ok:
    self.update_leds()
    if not self.x1.poll():
     self.stop();self.x1.close();self.x1_ok=False
     if self.leds:self.leds.close();self.leds=None
     self.x1_label.setText("X1 disconnected | output disarmed")
   elif time.monotonic()-self.retry>2:self.retry=time.monotonic();self.connect_x1()
 def closeEvent(self,e):
  self.timer.stop();self.stop();self.link.close()
  if self.x1:self.x1.close()
  if self.leds:self.leds.close()
  e.accept()
if __name__=="__main__":
 app=QApplication(sys.argv);r=Rack()
 try:
  w=Window(r);w.show();app.exec()
 finally:r.close()
