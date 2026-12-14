"""Optional offline rendering of fallback media. Run using tools/bake.sh."""
import subprocess
from PIL import Image
import moderngl as gl, numpy as np, json,os,sys,time
ctx=gl.create_context(standalone=True,backend='egl')
d=json.load(open('scene.json'))
s=d['shaders']; path='../../public/'
def shader(name):
 return '#version 330\n'+s[name].replace('precision highp float;','')
p=ctx.program(vertex_shader=shader('vertex'),fragment_shader=shader('fragment'))
g=ctx.program(vertex_shader=shader('glowVertex'),fragment_shader=shader('glowFragment'))
def buf(file):return ctx.buffer(open(file,'rb').read())
vao=ctx.vertex_array(p,[(buf('vertices'),'3f 3f 3f','position','tint','surface')],buf('indices'))
dots=[ctx.vertex_array(g,[(buf(k),'3f 3f 1f','position','tint','radius')]) for k in ['cars','glows']]
for i,im in enumerate(['facade.webp','sky.jpg','letters.png']):
 img=Image.open(path+im).convert('RGB')
 tex=ctx.texture(img.size,3,img.tobytes())
 tex.build_mipmaps()
 tex.use(location=i)
 p[im.split('.')[0]]=i
ctx.enable(gl.DEPTH_TEST |gl.PROGRAM_POINT_SIZE)
ctx.blend_func=(gl.ONE,gl.ONE)
W=int(sys.argv[1]);H=round(W/1.6);sz=(W,H)
samples=0
target=ctx.simple_framebuffer(sz,samples=samples)
target.use()
def draw(cam):
 t=time.time()
 target.clear(0,0,0,1)
 for prog in (p,g):
  prog['projectionMatrix']=tuple(cam['proj'])
  prog['viewMatrix']=tuple(cam['view'])
 p['cameraPosition']=tuple(cam['eye'])
 g['pixels']=H
 ctx.depth_mask=True
 ctx.disable(gl.BLEND)
 vao.render()
 ctx.enable(gl.BLEND)
 target.depth_mask=False
 for dot in dots:dot.render(gl.POINTS)
 target.depth_mask=True
def get(cam):
 draw(cam)
 return Image.frombytes('RGB',sz,target.read()).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
if sys.argv[2]=='angles':
 for cam in d['cams']:
  name=str(cam['i'])
  img=get(cam)
  if cam['a']:
   img.resize((1248,780),Image.Resampling.LANCZOS).save(path+'views/'+name+'-'+str(cam['a'])+'.webp',quality=85)
  else:
   img.resize((320,200),Image.Resampling.LANCZOS).save(path+'views/thumb-'+name+'.webp',quality=90)
elif sys.argv[2]=='static':
 vao=ctx.vertex_array(p,[(buf('idle-vertices'),'3f 3f 3f','position','tint','surface')],buf('idle-indices'))
 dots=dots[1:]
 for cam in d['cams']:
  if cam['a']!=0:continue
  name=str(cam['i'])
  img=get(cam)
  img.resize((1920,1200),Image.Resampling.LANCZOS).save(path+'views/'+name+'.webp',quality=92)
  raw=np.frombuffer(target.read(attachment=-1,components=1,dtype='f4'),dtype='f4').reshape((H,W))[::-1,:]
  depth=(.6*6500)/(6500-(6500-.6)*raw)
  depth=np.clip(depth,0,2000)
  small=Image.fromarray(depth).resize((800,500),Image.Resampling.NEAREST)
  # bit-packing in an opaque PNG avoids lossy depth and CORS.
  d16=np.uint16(np.array(small)*8)
  img=Image.fromarray(np.uint8(np.stack([d16>>8,d16&255,d16*0],axis=-1)))
  img.save(path+'depth/'+name+'.png',optimize=True)
  print(name,depth.min(),depth.max(),flush=True)
else:
 routes=json.load(open('flights.json'))
 for route in routes:
  i,j,frames=route['i'],route['j'],route['frames']
  folder=path+'flights/'
  out=folder+f'{i}-{j}.mp4'
  opts=['-an','-c:v','libx264','-preset','fast','-threads','3','-crf','22','-pix_fmt','yuv420p','-movflags','+faststart']
  proc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',str(W)+'x'+str(H),'-r','30','-i','-']+opts+[out],stdin=subprocess.PIPE)
  for k,cam in enumerate(frames):
   im=get(cam)

   proc.stdin.write(im.tobytes())
  proc.stdin.close()
  assert proc.wait()==0
  if j==(i+1)%5:
   subprocess.run(['ffmpeg','-loglevel','error','-y','-i',out,'-vf','reverse']+opts+[folder+f'{j}-{i}.mp4'],check=True)
  print(out,flush=True)
