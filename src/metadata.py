from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
bundle=root/"lv2/neboa-hybrid.lv2"
voices=["kick","snare","clap","closed_hat","open_hat","low_tom","high_tom","crash","metal","cowbell","clave"]
p=[("in_l","In L","in_audio"),("in_r","In R","in_audio"),("out_l","Out L","out_audio"),("out_r","Out R","out_audio")]
p+= [(s,n,"control",d,lo,hi) for s,n,d,lo,hi in [
("bpm","BPM",142,60,200),("run","Sequencer",0,0,1),("swing","Swing",0,0,.45),("accent","Accent",.4,0,1),("drum_level","Drums",.65,0,1),("scene","Scene",0,0,8),("amount","Intensity",0,0,1),("division","Roll division",4,1,16),
("sync_serial","Beat serial",0,0,1000000),("sync_beat","Beat in bar",1,1,4),("sync_age","Packet age ms",0,0,500),("link_required","Require LINK",0,0,1),("link_alive","LINK alive",0,0,1),("panic","Panic serial",0,0,1000000)]]
p += [("step","Step","out_control",0,0,15),("locked","LINK","out_control",0,0,1)]
p += [(v+"_mask",v+" steps","control",0,0,65535) for v in voices]
p += [(v+"_hit",v+" hit","control",0,0,1000000) for v in voices]
p += [(s,n,"control",d,0,1) for s,n,d in [
("kick_pitch","Kick tune",.35),("kick_decay","Kick decay",.4),("kick_drive","Kick drive",.3),
("snare_tone","Snare tone",.5),("snare_snap","Snare snappy",.6),("closed_hat_decay","Closed hat decay",.35),
("open_hat_decay","Open hat decay",.4),("tom_decay","Tom decay",.4),("master_drive","Drum drive",.08),("drum_crush","Drum crush",0)]]
p += [("pattern_serial","Pattern request","control",0,0,1000000),
("pattern_quantize","Pattern quantize","control",0,0,2),
("pattern_applied","Pattern applied","out_control",0,0,1000000),
("lanes_active","Active lanes","out_control",0,0,2047),
("fill_serial","Fill request","control",0,0,1000000),
("fill_state","Fill state","out_control",0,0,2)]
p += [("extra_mask","Extra layers","control",0,0,7),("extra_serial","Extra request","control",0,0,1000000),
("extra_active","Extra active","out_control",0,0,3),("voice_slot","Voice slot","control",0,0,2),
("voice_serial","Voice trigger","control",0,0,1000000),("voice_state","Voice state","out_control",0,0,2),
("extra_gain","Extra level","control",.65,0,1),("acid_root","Acid note","control",57,48,72),
("acid_color","Acid color","control",.45,0,1)]
lines=["@prefix lv2: <http://lv2plug.in/ns/lv2core#> .","@prefix doap: <http://usefulinc.com/ns/doap#> .","<urn:neboa:hybrid-v3> a lv2:Plugin ; doap:name \"NEBOA Hybrid V3\" ; lv2:port"]
ports=[]
for i,(sym,name,kind,*v) in enumerate(p):
 t={"in_audio":"lv2:InputPort, lv2:AudioPort","out_audio":"lv2:OutputPort, lv2:AudioPort","control":"lv2:InputPort, lv2:ControlPort","out_control":"lv2:OutputPort, lv2:ControlPort"}[kind]
 line=f'[ a {t}; lv2:index {i}; lv2:symbol "{sym}"; lv2:name "{name}"'
 if v:
  d,lo,hi=v;line+=f"; lv2:default {d}; lv2:minimum {lo}; lv2:maximum {hi}"
 ports.append(line+" ]")
(bundle/"hybrid.ttl").write_text("\n".join(lines)+"\n"+",\n".join(ports)+" .\n")
(bundle/"manifest.ttl").write_text('@prefix lv2: <http://lv2plug.in/ns/lv2core#> .\n@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .\n<urn:neboa:hybrid-v3> a lv2:Plugin ; lv2:binary <hybrid.so> ; rdfs:seeAlso <hybrid.ttl> .\n')
(root/"src/ports.json").write_text(json.dumps(p,indent=2))
