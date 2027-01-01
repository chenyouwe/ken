import * as G from '../render/index.js'
import {imageTexture} from './textures.js'
import {WELL} from './voyage.js'

// The accretion disc and its light bent over the pole are one billboard.
// The dark centre has the same apparent radius as the damaging core.
// A separate, world-aligned ring shows the pull radius on the chart.
const vertexShader=`
varying vec2 p;
void main(){
 p=(uv-.5)*6.8;
 gl_Position=projection*worldView*vec4(position,1.);
}`
const fragmentShader=`
uniform float t,tilt,roll;
uniform sampler2D dust;
varying vec2 p;
void main(){
 float s=sin(roll),c=cos(roll);
 vec2 v=mat2(c,s,-s,c)*p;
 float d=length(v),x=v.x;
 float pixel=clamp(fwidth(d),.002,.12);
 if(d>3.4)discard;
 float drag=(1.-tilt)*exp(-abs(x)*.95);
 float u=length(vec2(x,(v.y+.22*drag)/tilt));
 float a=atan(v.y,x+.00001);
 vec2 st=vec2(.47*u,.64*a-.22*t+.73*u);
 float textureBands=texture2D(dust,st).r;
 float fine=1.-smoothstep(.009,.074,fwidth(u));
 float bands=.68+.93*(textureBands-.42);
 bands+=.16*cos(18.*u-1.4*t)+fine*(.23*sin(59.*u-4.*a-2.*t)+.13*sin(113.*u-6.*a-3.1*t));
 float edge=1.-smoothstep(1.44,3.37,u);
 float arc=smoothstep(1.06,1.38,u)*edge*bands;
 float front=1.-smoothstep(-.18,.03,v.y);
 float boost=1.28-.73*smoothstep(-1.92,.95,x);
 float photon=abs(d-1.021);
 float lens=.054/(.045+photon)*(1.-smoothstep(1.,1.9,d));
 float farSide=length(vec2(x,v.y*(.86+.2*tilt)-.058));
 float bend=1.-smoothstep(.015,.37,abs(farSide-1.17));
 bend*=(.48+.18*cos(37.*d-a*4.+t)*fine+.55*textureBands)*(1.-tilt);
 vec3 hot=mix(vec3(.51,.17,.96),vec3(1.22,.56,.21),edge);
 hot+=vec3(.28,.36,.43)*smoothstep(.81,1.17,bands);
 vec3 glow=hot*arc*boost+vec3(.39,.19,1.)*exp(-photon*2.)*.43;
 glow+=vec3(1.,.69,.44)*(bend+lens)*boost;
 glow+=vec3(1.,.88,.77)*(1.-smoothstep(.0,.012+pixel,photon));
 float cut=1.-smoothstep(.967-pixel,1.006,d);
 glow=mix(glow,vec3(.005,.002,.016)+hot*arc*front*boost,cut);
 float opacity=max(cut,clamp(max(arc,lens+bend)+.27*exp(-photon*1.83),0.,1.));
 gl_FragColor=vec4(glow,opacity);
}`
export function gravity(w,index){
  const g=new G.Group(),u={dust:{value:imageTexture('rockMap')},t:{value:index},tilt:{value:1},roll:{value:0}}
  const disc=new G.Body(G.sheet(WELL.core*6.8,WELL.core*6.8),
    new G.Surface({uniforms:u,vertexShader,fragmentShader,transparent:true,depthWrite:false}))
  const far=new G.Body(G.annulus(WELL.radius-.1,WELL.radius,64),
    new G.Flat({color:0xac87ff,transparent:true,opacity:.3,side:G.Both,depthWrite:false}))
  g.position.set(w.x,w.y,0)
  g.add(disc,far)
  return {g,update(camera,t,k){
    disc.orientation.copyFrom(camera.orientation)
    u.t.value=t+index*3
    u.tilt.value=1-.78*k
    u.roll.value=k*(.34*Math.sin(index*3.7+1.8))
    far.visible=k<.55
  }}
}
