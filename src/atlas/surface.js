import { fragment } from '../city/shaders.js'

// Extend the tower material with the surrounding landscape, unfinished
// buildings and moving traffic. Roads share their centreline UV coordinates.
export const cityFragment = fragment
  .replace(
    'uniform sampler2D facade, sky, letters;',
    `
uniform sampler2D facade, sky, letters, groundPhoto;
uniform bool showSites, showPhoto;
uniform float seconds, focusDistance;
`,
  )
  .replace(
    'if(k==0.){',
    `
    if(k==12.){
      vec2 site=(vDelta+cameraPosition).xz;
      vec2 texel=(site+vec2(20000.,16000.))/vec2(54000.,36000.);
      vec3 albedo=texture(groundPhoto,clamp(texel,0.,1.)).rgb;
      col=showPhoto? albedo*vec3(.37,.44,.58)+vec3(.025,.042,.076):vec3(.115,.147,.186);
    }
    if(k==15. || k==16.) {
      vec2 site=(vDelta+cameraPosition).xz;
      vec2 texel=(site+vec2(20000.,16000.))/vec2(54000.,36000.);
      vec3 albedo=texture(groundPhoto,clamp(texel,0.,1.)).rgb;
      float fleck=fract(sin(dot(floor(site*.35),vec2(11.258,88.17)))*3287.84);
      col=(k==16. ? vec3(.098,.19,.27) : vec3(.04,.13,.115))*(.83+fleck*.31);
      if(showPhoto)col+=albedo*vec3(.18,.26,.32);
    }
    if(k==13.||k==14.) {
      vec2 cell=fract(uv*32.);
      float wall=step(.12,cell.y)*step(.10,cell.x);
      vec3 tint=showSites?vec3(1.1,.52,.09):vec3(.43,.44,.46);
      col=(k==14.)?tint:mix(tint,vec3(.086,.10,.12),wall*.86);
    }
    if(k==10.||k==11.){
      float s=uv.x<.5?-1.:1.;
      float offset=abs(uv.x-.5)*2.;
      float lanes=k==10.?1.:2.;
      float x=abs(fract(offset*lanes)-.5)*2.;
      float dash=step(.55,fract(uv.y*3.9));
      float lines=step(.95,x)*dash+step(.966,offset)+step(offset,.035);
      col=vec3(.125,.14,.18)+lines*vec3(.42,.38,.29);
      float lane=floor(offset*lanes);
      float speed=13.+lane*4.5+s*1.7;
      float forward=mod((uv.y*29.)*s-speed*seconds+lane*36.+s*12.,53.);
      float intensity=exp(-x*x*4.5)*exp(-abs(forward-15.)*.24);
      vec3 lamp=s>0.?vec3(1.13,.83,.46):vec3(.94,.115,.036);
      col+=vec3(.17,.083,.024)*(.55+.45*sin(uv.y*6.28));
      col+=lamp*(intensity*.68);
      if(abs(forward-15.)<2.15 && x<.49)col=(abs(forward-15.)>1.5)?lamp:vec3(.20,.23,.31);
      col+=lamp*.56*exp(-abs(forward-15.)*1.5);
    }
    if(k==0.){`,
  )
  .replace('dist*.00056', 'max(0.,dist-focusDistance*.69)*.00060')
  .replace('1190.,3030.,dist', '1190.,2700.,max(0.,dist-focusDistance*.5)')
