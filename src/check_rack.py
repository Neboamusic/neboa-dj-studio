import os,sys,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from PyQt6.QtWidgets import QApplication
from rack import Rack,jack,NAME
app=QApplication([])
r=Rack()
try:
 print("PARAMS",r.params[0],flush=True)
 assert all(s in r.params[0] for s in ["kick_hit","kick_mask","bpm","run","step","locked"])
 for _ in range(30):r.h.engine_idle();time.sleep(.02)
 graph=jack("jack_lsp","-c").splitlines()
 for k,line in enumerate(graph):
  if line.startswith(NAME+":"):assert k+1==len(graph) or not graph[k+1].startswith(" "),line
 print("CARLA_HYBRID_GRAPH_PASS",flush=True)
finally:r.close()
