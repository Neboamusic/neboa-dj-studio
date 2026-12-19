from test_native import Host,ix,d
import math
for bpm in (122.2,140,145):
 for swing in (0,.25):
  h=Host(64)
  try:
   h.set(bpm=bpm,run=1,swing=swing,kick_mask=0x1111)
   last=0;seen=[];frames=0
   for i in range(48000*24//64):
    d.contents.run(h.h,64);frames+=64;step=int(h.get("step"))
    if step!=last:
     assert step==(last+1)%16,(last,step)
     seen.append(frames);last=step
   assert len(seen)>150
   errors=[]
   for n,actual in enumerate(seen,1):
    exact=(n+(swing if n%2 else 0))*60*48000/(bpm*4)
    errors.append(actual-exact)
   assert min(errors)>-2 and max(errors)<66,(bpm,swing,min(errors),max(errors))
   print("CLOCK_BOUNDARIES_PASS",bpm,swing,len(seen),round(min(errors),2),round(max(errors),2),"frames")
  finally:h.close()
print("LONG_SAMPLE_CLOCK_PASS")
