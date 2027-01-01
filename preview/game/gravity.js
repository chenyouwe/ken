import * as T from 'three'
import {WELL} from './voyage.js'

// The accretion disc and its light bent over the pole are one billboard.
// The dark centre has the same apparent radius as the damaging core.
// A separate, world-aligned ring shows the pull radius on the chart.
const vertexShader=`
varying vec2 p;
void main(){
 p=(uv-.5)*6.8;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragmentShader=`
uniform float t,tilt,roll;
varying vec2 p;
void main(){
 float s=sin(roll),c=cos(roll);
 vec2 v=mat2(c,s,-s,c)*p;
 float d=length(v),x=v.x;
 if(d>3.4)discard;
 float u=length(vec2(x,v.y/tilt));
 float a=atan(v.y,x+.00001);
 float bands=.46+.21*sin(59.*u-4.*a-2.*t)+.16*sin(113.*u-6.*a-3.1*t)+.1*cos(12.*u+t);
 float edge=1.-smoothstep(1.7,3.35,u);
 float arc=smoothstep(1.03,1.36,u)*edge*(.51+bands);
 float front=1.-smoothstep(-.16,.03,v.y);
 float sweep=(1.-smoothstep(-.25,.95,x))*.5+.54;
 float light=abs(d-1.025);
 float lens=(.046/(.043+light))*(1.-smoothstep(1.,1.72,d));
 float pole=abs(length(vec2(x,v.y*1.05))-1.22);
 float bend=(1.-smoothstep(0.,.28,pole))*(.32+.21*sin(88.*d-a*8.+t))*(1.-tilt);
 vec3 hot=mix(vec3(.48,.25,1.),vec3(1.,.55,.18),edge);
 vec3 glow=hot*arc*sweep+vec3(.48,.25,.96)*exp(-light*3.)*.35;
 glow+=vec3(1.,.71,.44)*(bend+lens)*sweep;
 glow+=vec3(1.,.86,.74)*(1.-smoothstep(.0,.028,light));
 float cut=1.-smoothstep(.975,1.015,d);
 glow=mix(glow,vec3(.002,.001,.013)+hot*arc*front*sweep,cut);
 float opacity=max(cut,clamp(max(arc,lens+bend)+.24*exp(-light*2.),0.,1.));
 gl_FragColor=vec4(glow,opacity);
}`
export function gravity(w,index){
  const g=new T.Group(),u={t:{value:index},tilt:{value:1},roll:{value:0}}
  const disc=new T.Mesh(new T.PlaneGeometry(WELL.core*6.8,WELL.core*6.8),
    new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,transparent:true,depthWrite:false}))
  const far=new T.Mesh(new T.RingGeometry(WELL.radius-.1,WELL.radius,64),
    new T.MeshBasicMaterial({color:0xac87ff,transparent:true,opacity:.3,side:T.DoubleSide,depthWrite:false}))
  far.material.forceSinglePass=true
  g.position.set(w.x,w.y,0)
  g.add(disc,far)
  return {g,update(camera,t,k){
    disc.quaternion.copy(camera.quaternion)
    u.t.value=t+index*3
    u.tilt.value=1-.78*k
    u.roll.value=k*(.34*Math.sin(index*3.7+1.8))
    far.visible=k<.55
  }}
}
