"""Optional: render district views with the same shader and geometry used by WebGL."""
import json,moderngl as gl,tempfile,sys,subprocess,struct
from pathlib import Path
from PIL import Image
ctx=gl.create_context(standalone=True,backend='egl')
target=ctx.simple_framebuffer((1600,1000))
target.use()
ctx.enable(gl.DEPTH_TEST)
output=Path('public/districts')
output.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as folder:
    base=Path(folder)
    proc=subprocess.Popen(['node','tools/atlas/export-flight.mjs',folder],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
    def vao(v,i):
        vb,ib=ctx.buffer(v),ctx.buffer(i)
        return (ctx.vertex_array(prog,[(vb,'3f 3f 3f','position','tint','surface')],ib),vb,ib)
    def local(name):
        return vao((base/(name+'.v')).read_bytes(),(base/(name+'.i')).read_bytes())
    prog=None
    for key in (sys.argv[1:] or list(range(42))):
        print(key,file=proc.stdin,flush=True)
        cam=json.loads(proc.stdout.readline())
        if prog is None:
            src=json.loads((base/'scene.json').read_text())
            def code(k):return '#version 330\n'+src[k].replace('precision highp float;','')
            prog=ctx.program(vertex_shader=code('vertex'),fragment_shader=code('fragment'))
            tex=[]
            for n,(label,image) in enumerate([('facade','facade.webp'),('sky','sky.jpg'),('letters','letters.png'),('groundPhoto','atlas/earth.webp')]):
                im=Image.open('public/'+image).convert('RGB')
                t=ctx.texture(im.size,3,im.tobytes())
                t.build_mipmaps()
                t.use(location=n)
                tex.append(t)
                prog[label]=n
            core=local('core')
            ground=vao(b''.join(struct.pack('9f',x,-.07,z,0,0,0,0,0,12) for x,z in [(-62000,-42000),(58000,-42000),(58000,59000),(-62000,59000)]),struct.pack('6I',0,1,2,0,2,3))
        target.clear(0,0,0,1)
        prog['projectionMatrix']=tuple(cam['projection'])
        prog['viewMatrix']=tuple(cam['view'])
        prog['cameraPosition']=tuple(cam['eye'])
        prog['showSites']=False
        prog['showPhoto']=True
        prog['seconds']=0
        prog['focusDistance']=cam['radius']
        core[0].render()
        ground[0].render()
        if (base/'local.i').stat().st_size:
            draw=local('local')
            draw[0].render()
            for obj in draw:obj.release()
        result=Image.frombytes('RGB',target.size,target.read()).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        result.save(output/(str(key)+'.webp'),quality=84)
        print('Rendered',key,flush=True)
    proc.stdin.close()
    proc.wait()
