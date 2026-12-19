"""Passive PRO DJ LINK beat receiver. Never sends packets or impersonates players.
Classic 96-byte beat packet layout: Deep Symmetry DJ Link Ecosystem Analysis.
Model-specific XDJ-AZ packet compatibility still requires live hardware.
"""
import socket,time
MAGIC=b"Qspt1WmJOL"
def parse_beat(packet):
 if len(packet)!=96 or packet[:10]!=MAGIC or packet[10]!=0x28:return None
 player=packet[0x21];beat=packet[0x5c]
 if not 1<=player<=16 or packet[0x5f]!=player or not 1<=beat<=4:return None
 name=packet[0x0b:0x1f].split(b"\0",1)[0].decode("ascii","replace").strip()
 raw=int.from_bytes(packet[0x5a:0x5c],"big")
 pitch=int.from_bytes(packet[0x54:0x58],"big")
 bpm=raw/100*pitch/1048576
 if not name or not 100<=bpm<=180:return None
 return {"name":name,"player":player,"bpm":bpm,"beat":beat}
class Listener:
 def __init__(self):self.sock=None;self.sources={}
 def start(self,iface="eno2"):
  if self.sock:return
  s=socket.socket(socket.AF_INET,socket.SOCK_DGRAM)
  try:
   s.setsockopt(socket.SOL_SOCKET,socket.SO_BINDTODEVICE,iface.encode()+b"\0")
   s.bind(("",50001));s.setblocking(False)
  except BaseException:s.close();raise
  self.sock=s
 def poll(self):
  if not self.sock:return {}
  now=time.monotonic()
  for _ in range(64):
   try:packet,addr=self.sock.recvfrom(1024)
   except BlockingIOError:break
   beat=parse_beat(packet)
   if beat:self.sources[(addr[0],beat["player"])]=(time.monotonic(),beat)
  now=time.monotonic();self.sources={k:v for k,v in self.sources.items() if now-v[0]<2}
  return dict(self.sources)
 def close(self):
  if self.sock:self.sock.close()
  self.sock=None;self.sources.clear()
