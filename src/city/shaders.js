// The atlas and vertex colours are authored in display space. RawShaderMaterial
// keeps gradients, haze and point glows consistent across the WebGL and still views.
export const vertex = `
precision highp float;
uniform mat4 projectionMatrix, viewMatrix;
uniform vec3 cameraPosition;
in vec3 position, tint, surface;
out vec3 vColor, vSurface, vDelta;
out float vHeight;
void main(){
  vColor=tint;
  vSurface=surface;
  vHeight=position.y;
  vec3 p=position;
  if(surface.z==8.) p+=cameraPosition;
  vDelta=p-cameraPosition;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}
`
export const fragment = `
precision highp float;
uniform sampler2D facade, sky, letters;
in vec3 vColor, vSurface, vDelta;
in float vHeight;
uniform vec3 cameraPosition;
out vec4 frag;
const float TAU=6.28318531;
vec3 atmosphere(vec3 dir){
  float u=atan(dir.x,-dir.z)/TAU+.708;
  float h=asin(clamp(dir.y,-1.,1.));
  float edge=smoothstep(.14,.255,abs(fract(u)-.684));
  float v=.903-max(0.,h)*.72;
  vec3 tex=texture(sky,vec2(u,clamp(v,.04,.975))).rgb;
  float peak=max(0.,1.-abs(fract(u)-.665)*5.);
  
  vec3 horizon=mix(vec3(.39,.449,.64),vec3(1.,.628,.41),peak);
  vec3 grad=mix(horizon,vec3(.085,.15,.347),smoothstep(-.03,.316,h));
  vec3 detail=(tex-vec3(.65,.566,.705))*(1.-.82*edge);
  vec3 dusk=grad+detail*vec3(.69,.36,.29)+vec3(.01,.023,.088);
  dusk=mix(dusk,horizon,smoothstep(.01,.095,.09-h));
  float ridge=.009*sin(u*45.)+.0045*sin(u*205.)+.0015*sin(u*881.)+.0009*cos(u*2150.)+.0007*sin(u*3501.);
  dusk=mix(dusk,vec3(.263,.273,.413)+.26*horizon, .41*(1.-smoothstep(-.013,.004,h-ridge+.009)));
  return mix(dusk,vec3(.06,.108,.235)+detail*.33,smoothstep(.24,.51,h));
}
void main(){
  vec2 uv=vSurface.xy;
  float k=floor(vSurface.z+.5);
  float dist=length(vDelta);
  vec3 dir=vDelta/dist;
  vec3 col=vColor;
  if(k==8.){
    col=atmosphere(dir);
  }else{
    if(k>=1. && k<=4.){
      float id=k-1.;
      vec2 coord=.5*(vec2(mod(id,2.),floor(id*.5))+fract(uv));
      vec3 f=textureGrad(facade,coord,dFdx(uv)*.5,dFdy(uv)*.5).rgb;
      float light=smoothstep(.36,.9,max(f.r,f.b));
      col=mix(f*vColor, f*1.08,light*.69);
      if(k==2.)col+=vec3(.065,.084,.121)*smoothstep(38.,155.,vHeight);
      vec3 face=normalize(cross(dFdx(vDelta),dFdy(vDelta)));
      vec3 ray=reflect(dir,face);
      float horizon=1.-smoothstep(-.03,.3,abs(ray.y-.08));
      float gold=pow(max(0.,dot(ray,normalize(vec3(-.26,.1,-1.)))),7.);
      col+=(vec3(.06,.085,.14)+gold*vec3(.42,.15,.03))*(.2+.8*horizon)*(.84-.64*light)*smoothstep(-8.,65.,vHeight);
    }else if(k==9.){
      // Glass, ceramic screening and recessed office suites in world space.
      vec3 local=vDelta+cameraPosition-vec3(-1102.,0.,1252.5);
      vec2 p=mat2(.9945,-.1048,.1048,.9945)*local.xz;
      vec3 normal=normalize(cross(dFdx(vDelta),dFdy(vDelta)));
      vec3 refl=reflect(dir,normal);
      float u=(abs(p.x)>abs(p.y)?p.y:p.x);
      if(abs(normal.z)>.39 && abs(normal.x)>.39)
        u=(abs(p.x)-abs(p.y))*.7071;
      float f=(vHeight-6.4)/3.8;
      float id=floor(f)*73.+floor(u/3.75)+step(0.,p.x)*316.;
      float lit=fract(sin(id*.317)*713.82);
      float warm=step(.79,lit);
      float aperture=smoothstep(.13,.22,fract(f))*(1.-smoothstep(.79,.91,fract(f)));
      float frame=1.-smoothstep(.04,.11,abs(fract(u/1.25)-.5));
      vec3 glass=mix(vec3(.045,.095,.14),vec3(.17,.31,.41),.65+.32*refl.y);
      vec3 room=mix(vec3(.16,.25,.33),mix(vec3(1.,.77,.49),vec3(.82,.92,1.),step(.90,lit)),warm);
      glass=mix(glass,room,aperture*mix(.42,.92,warm))*(1.-.47*frame);
      float rib=1.-smoothstep(.02,.08,abs(fract(u/2.5)-.5));
      float bands=smoothstep(.69,.95,fract(f*8.));
      float aa=1.-smoothstep(.28,.7,fwidth(f)*8.);
      vec3 veil=vec3(.64,.58,.47)*(.54+.45*abs(normal.z));
      col=mix(glass,veil,.12+mix(.085,bands*.39,aa)+rib*.46)*vColor+vec3(.006,.019,.035);
      col+=vec3(.035,.042,.061)*smoothstep(52.,118.,vHeight);
    }else if(k==5. || k==6.){
      float x=abs(uv.x-.5)*2.;
      float d=k==6.?3.:2.;
      float stripe=abs(fract((x-.09)/.85*d+.5)-.5);
      float lane=(1.-smoothstep(.009,.04,stripe))*step(.57,fract(uv.y*4.));
      float edge=1.-smoothstep(.006,.025,min(abs(x-.94),abs(x-.09)));
      float a=sin(uv.y*6.283)*.5+.5;
      col+=vec3(.31,.145,.044)*(.39+.61*a)*(.5+.5*x);
      col+=vec3(.51,.42,.26)*max(lane,edge);
    }else if(k==7.){
      col=texture(letters,uv).rgb;
    }
    if(k==0.){
      vec3 pos=vDelta+cameraPosition;
      float ao=smoothstep(-5.,33.,pos.y);
      float glow=.5+.25*sin(pos.x*.155)+.25*cos(pos.z*.12);
      col*=mix(vec3(.44,.49,.66),vec3(.91,.88,.98),ao);
      col+=vec3(.14,.062,.015)*(1.-ao)*glow*glow;
    }
    float fog=1.-exp(-pow(dist*.00056,2.04));
    vec3 haze=mix(vec3(.24,.297,.426),vec3(.85,.57,.54),max(0.,1.-1.8*abs(dir.x+.27))*.37);
    col=mix(col,haze,fog);
    float farFog=smoothstep(1190.,3030.,dist);
    if(farFog>0.)col=mix(col,atmosphere(dir),farFog);
  }
  frag=vec4(col,1.);
}
`
export const glowVertex = `
precision highp float;
uniform mat4 projectionMatrix,viewMatrix;
uniform float pixels;
in vec3 position,tint;
in float radius;
out vec3 vLight;
void main(){
  vec4 p=viewMatrix*vec4(position,1.);
  float size=radius*pixels*projectionMatrix[1][1]/max(1.,-2.*p.z);
  gl_Position=projectionMatrix*p;
  gl_PointSize=clamp(size,2.,145.);
  vLight=tint*min(1.,size*.46)*exp(p.z*.00104);
}
`
export const glowFragment = `
precision highp float;
in vec3 vLight;
out vec4 frag;
void main(){
  vec2 d=gl_PointCoord*2.-1.;
  float r=dot(d,d);
  float f=1.55*exp(-r*380.)+.48*exp(-r*60.)+.25*exp(-r*10.)+.075*exp(-r*3.);
  frag=vec4(vLight*f,1.);
}
`
