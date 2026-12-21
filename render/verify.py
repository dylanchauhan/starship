"""Decode every movie frame and check for empty, static or missing images."""
from pathlib import Path
import subprocess,sys
movie=Path(__file__).resolve().parents[1]/'player/Flight15-Starbase.mp4'
ff=sys.argv[1] if len(sys.argv)>1 else 'ffmpeg'
meta=subprocess.run([ff,'-hide_banner','-i',str(movie)],stderr=subprocess.PIPE,text=True).stderr
for line in meta.splitlines():
 if any(k in line for k in ('Duration:', 'Video:', 'Audio:')):print(line)
assert '3840x2160' in meta and '60 fps' in meta and 'stereo' in meta and '00:00:33.00' in meta
proc=subprocess.Popen([ff,'-v','error','-xerror','-i',str(movie),'-an','-vf','scale=128:72:flags=fast_bilinear,format=gray','-fps_mode','passthrough','-f','rawvideo','-'],stdout=subprocess.PIPE)
blank=[];same=[];last=None;count=0;low=255
while True:
 b=proc.stdout.read(128*72)
 if not b:break
 assert len(b)==128*72
 # Exclude the HUD so an empty frame with bright text also fails.
 region=b[128*4:128*56]
 mean=sum(region)/len(region)
 low=min(mean,low)
 if mean<8 or max(region)<18:blank.append(count)
 if last==region:same.append(count)
 last=region;count+=1
print('Decoded',count,'black',blank[:10],'identical consecutive images',len(same),'minimum mean luma',round(low,2))
assert proc.wait()==0 and count==1980 and not blank
