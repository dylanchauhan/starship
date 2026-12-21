from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
import os,subprocess,sys,time
root=Path(__file__).resolve().parents[1]
os.chdir(root/'player')
ff=sys.argv[1] if len(sys.argv)>1 else 'ffmpeg'
port=49165
job=None
frame=0
class Server(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  if self.path=='/produce':
   data=(Path('index.html').read_text().split('<script type="module">')[0]+'<script type="module">'+(root/'render/produce.js').read_text().replace('let i=0;i<1980',f'let i={frame};i<1980')+'</script></body></html>').encode()
   self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
  else:super().do_GET()
 def do_POST(self):
  global frame,job,start
  n=int(self.headers.get('Content-Length',0))
  if self.headers.get('Origin')!=f'http://127.0.0.1:{port}' or self.path!=f'/encode/{frame}' or not 0<n<12000000 or frame>=1980:return self.send_error(400)
  data=self.rfile.read(n)
  if data[:2]!=b'\xff\xd8':return self.send_error(400)
  if frame==0:
   start=time.time()
   job=subprocess.Popen([ff,'-nostdin','-loglevel','error','-n','-f','image2pipe','-framerate','60','-vcodec','mjpeg','-i','pipe:0','-i','sound.m4a','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=nv12','-c:v','h264_videotoolbox','-b:v','21000k','-g','60','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-c:a','copy','-metadata','comment=Contains modified Copernicus Sentinel data 2026. USGS The National Map.','-movflags','+faststart','Flight15-Nose.mp4'],stdin=subprocess.PIPE)
  job.stdin.write(data)
  frame+=1
  if frame%60==0 or frame==1:
   (root/'render/progress').write_text(f'{frame} frames, {time.time()-start:.1f}s')
  if frame==1980:
   job.stdin.close()
   if job.wait():return self.send_error(500)
   (root/'render/progress').write_text('Complete')
  self.send_response(204);self.end_headers()
print('http://127.0.0.1:49165/produce',flush=True)
ThreadingHTTPServer(('127.0.0.1',port),Server).serve_forever()
