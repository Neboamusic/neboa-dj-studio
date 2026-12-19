#!/usr/bin/env python3
"""Offline, non-destructive clip preparation. Never change clips in a running rack."""
import argparse,fcntl,hashlib,json,os,shutil,subprocess,tempfile,wave
from pathlib import Path
import numpy as np
BASE=Path(__file__).resolve().parent
SLOTS=BASE/"assets/slots.json"
CLIPS=BASE/"lv2/neboa-hybrid.lv2/clips"
def digest(p):
 h=hashlib.sha256()
 with open(p,"rb") as f:
  for b in iter(lambda:f.read(1024*1024),b""):h.update(b)
 return h.hexdigest()
def load_slots():
 return json.loads(SLOTS.read_text())
def save_clip(slot,source,bpm=None):
 source=Path(source).expanduser().resolve(strict=True)
 if not source.is_file() or source.stat().st_size>100_000_000:raise ValueError("Archivo no valido o mayor de 100 MB")
 if slot not in ("voice-1","voice-2","voice-3","loop"):raise ValueError("Slot no valido")
 if slot=="loop" and not (bpm is not None and 100<=bpm<=180):raise ValueError("BPM entre 100 y 180")
 runtime=Path(os.environ.get("XDG_RUNTIME_DIR",f"/run/user/{os.getuid()}"))
 with open(runtime/"neboa-hybrid-v3.lock","a") as lock:
  try:fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
  except BlockingIOError:raise RuntimeError("Cierra HYBRID antes de sustituir un clip.")
  state=load_slots()
  # Decode only a bounded section; this prevents accidental import of an entire track.
  raw=subprocess.check_output(["ffmpeg","-v","error","-nostdin","-i",str(source),"-t","13","-ar","48000","-ac","1","-f","f32le","-"],timeout=20)
  x=np.frombuffer(raw,dtype="<f4").copy()
  if not np.isfinite(x).all() or len(x)<2400 or len(x)>12*48000:raise ValueError("Clip entre 0,05 y 12 segundos")
  if slot=="loop":
   n=round(4*60*48000/bpm)
   if abs(len(x)-n)>4800:raise ValueError("El loop debe durar exactamente 1 compas de 4 tiempos a los BPM indicados (tolerancia 100 ms).")
   if len(x)<n:x=np.pad(x,(0,n-len(x)))
   else:x=x[:n]
   target=.32
  else:target=.68
  peak=float(np.max(np.abs(x)))
  if peak<.001:raise ValueError("Clip demasiado silencioso")
  x*=target/peak
  fade=min(240,len(x)//4)
  x[:fade]*=np.linspace(0,1,fade);x[-fade:]*=np.linspace(1,0,fade)
  sha=digest(source);imports=BASE/"assets/imports";imports.mkdir(exist_ok=True)
  original=imports/(sha+source.suffix.lower())
  if not original.exists():shutil.copy2(source,original)
  if digest(original)!=sha:raise RuntimeError("Error al verificar el original")
  dest=CLIPS/(slot+".f32")
  backup=imports/(digest(dest)+".f32") if dest.exists() else None
  if backup and not backup.exists():shutil.copy2(dest,backup)
  temp=dest.with_suffix(".tmp");temp.write_bytes(x.astype("<f4").tobytes())
  # Preserve earlier sample on manifest/write failure.
  entry={"label":source.stem[:48],"source_sha256":sha,"original":str(original.relative_to(BASE)),"frames":len(x),"bpm":bpm,"clip_sha256":digest(temp)}
  new=dict(state);new[slot]=entry
  mf=SLOTS.with_suffix(".tmp");mf.write_text(json.dumps(new,indent=2,ensure_ascii=False))
  os.replace(temp,dest)
  try:os.replace(mf,SLOTS)
  except BaseException:
   if backup:shutil.copy2(backup,dest)
   raise
  return entry
def gui():
 from PyQt6.QtWidgets import QApplication,QWidget,QVBoxLayout,QLabel,QPushButton,QComboBox,QSpinBox,QFileDialog,QMessageBox
 app=QApplication([]);w=QWidget();w.setWindowTitle("NEBOA / Preparar clips");w.resize(530,250)
 layout=QVBoxLayout(w);title=QLabel("Prepara una vez. Dispara desde el X1.");title.setStyleSheet("font-size:20px;font-weight:bold");layout.addWidget(title)
 info=QLabel("Cierra HYBRID antes de importar. El original se conserva. Voces de hasta 12 s; loop de 1 compas a su BPM real.");info.setWordWrap(True);layout.addWidget(info)
 combo=QComboBox()
 for k in ("voice-1","voice-2","voice-3","loop"):combo.addItem(k.upper()+" | "+load_slots()[k]["label"],k)
 layout.addWidget(combo)
 bpm=QSpinBox();bpm.setRange(100,180);bpm.setValue(126);bpm.setSuffix(" BPM del loop");layout.addWidget(bpm)
 b=QPushButton("Seleccionar archivo e importar");layout.addWidget(b)
 def do():
  f,_=QFileDialog.getOpenFileName(w,"Selecciona audio propio",str(BASE/"assets"),"Audio (*.wav *.flac *.ogg *.mp3 *.aiff *.aif)")
  if not f:return
  try:
   k=combo.currentData();entry=save_clip(k,f,bpm.value() if k=="loop" else None)
   combo.setItemText(combo.currentIndex(),k.upper()+" | "+entry["label"])
   QMessageBox.information(w,"Importado","Clip listo. Abre HYBRID para cargarlo.")
  except Exception as e:QMessageBox.warning(w,"No importado",str(e))
 b.clicked.connect(do);w.show();app.exec()
if __name__=="__main__":
 parser=argparse.ArgumentParser()
 parser.add_argument("--slot");parser.add_argument("--file");parser.add_argument("--bpm",type=float)
 args=parser.parse_args()
 if args.slot and args.file:print(json.dumps(save_clip(args.slot,args.file,args.bpm),ensure_ascii=False))
 else:gui()
