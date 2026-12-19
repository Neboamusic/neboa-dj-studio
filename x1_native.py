"""X1 MK1 Linux joystick input. No USB driver detach, writes or root.
Layout derived from Opa-/x1-mk1-usb2midi board.yml (Apache-2.0) and
Linux snd-usb-caiaq input.c; see SOURCES.md. Physical check still required.
"""
import array,fcntl,json,os,pathlib,struct
BASE=pathlib.Path(__file__).resolve().parent
LAYOUT=json.loads((BASE/"x1-layout.json").read_text())
class Decoder:
 def __init__(self,axes,buttons,emit):
  self.axes=list(axes);self.buttons=list(buttons);self.emit=emit
  self.last={};self.pressed=set()
 def event(self,data):
  _,value,kind,idx=struct.unpack("IhBB",data)
  init=bool(kind&0x80);kind&=0x7f
  if kind==1 and idx<len(self.buttons):
   name=LAYOUT["buttons"].get(str(self.buttons[idx]))
   if name is None:return
   old=name in self.pressed
   if value:self.pressed.add(name)
   else:self.pressed.discard(name)
   if not init and old!=bool(value):self.emit(name,"button",bool(value))
  elif kind==2 and idx<len(self.axes):
   item=LAYOUT["axes"].get(str(self.axes[idx]))
   if item is None:return
   name,mode=item
   if mode=="relative":
    v=max(0,min(15,round((value+32767)*15/65534)))
    prev=self.last.get(name,v);self.last[name]=v
    delta=(v-prev+8)%16-8
    if not init and delta and abs(delta)<8:self.emit(name,mode,delta)
   else:
    v=max(0,min(1,(value+32767)/65534))
    prev=self.last.get(name,v)
    if init or name not in self.last:self.last[name]=v
    elif abs(v-prev)>=.005:
     self.last[name]=v;self.emit(name,mode,v)
class X1:
 def __init__(self,emit):
  self.fd=None;self.decoder=None;self.emit=emit
 def connect(self):
  if self.fd is not None:return True
  for p in pathlib.Path("/sys/class/input").glob("js*"):
   fd=None
   try:
    if (p/"device/name").read_text().strip()!="Traktor Kontrol X1":continue
    fd=os.open("/dev/input/"+p.name,os.O_RDONLY|os.O_NONBLOCK)
    axes=array.array("B",[0]*64);buttons=array.array("H",[0]*512)
    na=array.array("B",[0]);nb=array.array("B",[0])
    fcntl.ioctl(fd,0x80016a11,na,True);fcntl.ioctl(fd,0x80016a12,nb,True)
    fcntl.ioctl(fd,0x80406a32,axes,True);fcntl.ioctl(fd,0x84006a34,buttons,True)
    if set(axes[:na[0]])!={int(x) for x in LAYOUT["axes"]}:raise OSError("Unexpected axes")
    if not {int(x) for x in LAYOUT["buttons"]}.issubset(set(buttons[:nb[0]])):raise OSError("Unexpected buttons")
    self.fd=fd;self.decoder=Decoder(axes[:na[0]],buttons[:nb[0]],self.emit)
    return True
   except OSError:
    if fd is not None:os.close(fd)
  return False
 def poll(self):
  if self.fd is None:return False
  try:
   for _ in range(128):
    raw=os.read(self.fd,8)
    if len(raw)!=8:raise OSError("Device disconnected")
    self.decoder.event(raw)
   return True
  except BlockingIOError:return True
  except OSError:self.close();return False
 def close(self):
  if self.fd is not None:os.close(self.fd)
  self.fd=None;self.decoder=None
