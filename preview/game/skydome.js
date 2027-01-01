import * as T from 'three'
import {glow,seeded,tau} from '../machinery.js'

import {imageTexture} from './textures.js'
// Use a single, embedded panorama. Sector lighting and rotation are uniforms,
// so entering a sector doesn't compile or repaint six off-screen sky faces.
const vertexShader=`
varying vec3 n;
void main(){
 n=position;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const backdrop=`
varying vec3 n;
uniform sampler2D pano;
uniform float tilt,roll,flare;
uniform vec3 skyTint,under;
void main(){
 vec3 d=normalize(n);
 d.yz=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*d.yz;
 d.xz=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*d.xz;
 vec2 uv=vec2(fract(.635+atan(d.x,d.y)*.15915494),.5+asin(clamp(d.z,-1.,1.))*.31830989);
 vec3 dust=texture2D(pano,uv).rgb;
 float seam=smoothstep(0.,.048,min(uv.x,1.-uv.x));
 float lum=dot(dust,vec3(.25,.58,.17));
 vec3 cloud=mix(dust,vec3(lum),.56)*skyTint;
 gl_FragColor=vec4(under+cloud*mix(.0,.9,seam)+vec3(flare*.06,0.,0.),1.);
}`
const worldVertex=`
varying vec3 normalW,eye;
varying vec2 mapUV;
void main(){
 mapUV=uv;
 normalW=mat3(modelMatrix)*normal;
 vec4 w=modelMatrix*vec4(position,1.);
 eye=cameraPosition-w.xyz;
 gl_Position=projectionMatrix*viewMatrix*w;
}`
const surface=`
uniform sampler2D topo;
uniform float spin,zone;
varying vec3 normalW,eye;
varying vec2 mapUV;
void main(){
 vec3 n=normalize(normalW),v=normalize(eye),l=normalize(vec3(.78,-.14,.63));
 float light=dot(n,l),rim=1.-max(0.,dot(n,v)),day=smoothstep(-.16,.68,light);
 vec2 uv=vec2(fract(mapUV.x+spin),mapUV.y);
 vec3 land=texture2D(topo,uv).rgb;
 float rock=dot(land,vec3(.30,.59,.11));
 vec3 surf=land,air=vec3(.16,.56,1.1),heat=vec3(0.);
 if(zone>.5&&zone<1.5){
   float y=uv.y+.02*(rock-.5);
   float swirls=.28*sin(133.*y)+.12*sin(403.*y)+.48*sin(44.*y)+.1*sin(855.*y);
   surf=mix(vec3(.1,.27,.41),vec3(.76,.98,1.),.58+swirls*.28+rock*.17);
   air=vec3(.27,.84,.99);
 }else if(zone>1.5&&zone<2.5){
   float lava=1.-smoothstep(.025,.14,abs(rock-.42));
   surf=mix(vec3(.13,.06,.05),vec3(.66,.22,.09),rock);
   heat=vec3(1.,.23,.025)*pow(lava,2.)*.84;
   air=vec3(1.,.31,.09);
 }else if(zone>2.5){
   surf=vec3(.04,.024,.085)*rock;
   air=vec3(.76,.34,1.);
 }
 vec3 col=surf*(.055+day*.84)*(.86+.32*max(0.,light))+heat;
 col+=air*(.28*pow(rim,2.8)+.81*pow(rim,8.))*(.19+.93*day);
 col+=vec3(.57,.84,1.)*pow(rim,19.)*day;
 gl_FragColor=vec4(col,1.);
}`
const rings=`
uniform float zone;
varying vec3 n;
void main(){
 float r=length(n.xy),p=(r-1.21)/.98;
 float a=.46+.18*sin(r*62.)+.09*sin(r*350.)+.12*cos(r*149.);
 a*=smoothstep(.0,.06,p)*(1.-smoothstep(.83,1.,p))*(.12+.88*smoothstep(.011,.023,abs(p-.51)));
 vec3 c=zone>2.5?mix(vec3(1.,.66,.39),vec3(.54,.21,1.),p):mix(vec3(.78,.91,1.),vec3(.32,.54,.72),p);
 gl_FragColor=vec4(c,a*(.37+.63*smoothstep(-.7,.17,n.x)));
}`
// The planet is viewed from space. Only the thin visible limb needs
// atmospheric shading, so put one annulus at the tangent to the sphere.
const atmos=`
varying vec3 n;
uniform vec3 rim;
void main(){
 float height=max(0.,length(n.xy)-.998);
 float a=exp(-height*56.)*(1.-smoothstep(.042,.096,height));
 gl_FragColor=vec4(rim,.48*a);
}`
const zones={
  belt:[[.78,1.05,1.18],[.008,.02,.051],-.04,0x459bff],
  frost:[[.84,1.4,1.62],[.012,.028,.061],.7,0x93faff],
  ember:[[1.88,.63,.3],[.047,.012,.018],-1.3,0xff5a21],
  void:[[.8,.4,1.4],[.012,.006,.036],-2.15,0x9860ff]
}
export function createSky(scene){
  const sky=new T.Group(),system=new T.Group()
  scene.add(sky,system)
  const uniforms={pano:{value:imageTexture('deepSky')},topo:{value:imageTexture('farWorld')},tilt:{value:0},roll:{value:0},flare:{value:0},
    skyTint:{value:new T.Vector3()},under:{value:new T.Vector3()},rim:{value:new T.Color()},zone:{value:0},spin:{value:0}}
  const dome=new T.Mesh(new T.BoxGeometry(440,440,440),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms,vertexShader,fragmentShader:backdrop}))
  dome.renderOrder=-30
  const r=seeded(8021),pos=[],tint=[]
  for(let i=0;i<3100;i++){
    const z=r()*2-1,a=r()*tau,d=270*Math.sqrt(1-z*z),b=.12+r()**3*.83
    pos.push(d*Math.cos(a),d*Math.sin(a),270*z)
    tint.push(b*(i%7?.66:1),b*.85,b*(i%7?1:.56))
  }
  const stars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)).setAttribute('color',new T.Float32BufferAttribute(tint,3)),
    new T.PointsMaterial({size:1.24,sizeAttenuation:false,vertexColors:true,depthWrite:false,transparent:true,blending:T.AdditiveBlending}))
  stars.renderOrder=-25
  sky.add(stars,dome)
  const sun=new T.Group();sky.add(sun)
  glow(sun,[0,0,0],0xffebce,20,20,1.8)
  glow(sun,[0,0,0],0x9bdfff,112,112,.49)
  glow(sun,[0,0,0],0xaee5ff,126,1.5,.55)
  const sphere=new T.SphereGeometry(1,48,28)
  const world=new T.Mesh(sphere,new T.ShaderMaterial({uniforms,vertexShader:worldVertex,fragmentShader:surface}))
  const halo=new T.Mesh(new T.RingGeometry(.985,1.098,112),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:atmos,depthWrite:false,transparent:true,blending:T.AdditiveBlending}))
  const radial=new T.Vector3(),pole=new T.Vector3(0,0,1)
  const band=new T.Mesh(new T.RingGeometry(1.21,2.19,120),new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:rings,side:T.DoubleSide,depthWrite:false,transparent:true}))
  band.material.forceSinglePass=true
  system.add(world,halo,band)
  const far=new T.Vector3(),low=new T.Vector3()
  return {
    settle(zone){
      const [sky,base,roll,rim]=zones[zone]
      uniforms.skyTint.value.set(...sky)
      uniforms.under.value.set(...base)
      uniforms.roll.value=roll
      uniforms.zone.value=Object.keys(zones).indexOf(zone)
      uniforms.rim.value.setHex(rim)
      band.visible=zone==='frost'||zone==='void'
      band.rotation.set(zone==='frost'?.38:-.28,.32,-.2)
      sun.visible=zone!=='void'
    },
    update(camera,k,t,flash,eco){
      stars.geometry.setDrawRange(0,eco?1100:3100)
      sky.position.copy(camera.position)
      uniforms.tilt.value=(1-k)*1.11+.062
      uniforms.flare.value=flash
      uniforms.spin.value=.12+t*.0009
      sun.position.set(65,182,-110+146*k)
      const side=uniforms.zone.value===2?1:-1
      low.set(16*side,28,-98);far.set(35*side,136,-52)
      system.position.lerpVectors(low,far,k).addScaledVector(camera.position,.66+.27*k)
      system.scale.setScalar((28+17*k)*(band.visible?.71:1))
      world.rotation.x=.9+.64*k
      world.rotation.y=.28
      radial.subVectors(camera.position,system.position)
      const ratio=system.scale.x/radial.length()
      radial.normalize()
      halo.position.copy(radial).multiplyScalar(ratio)
      halo.quaternion.setFromUnitVectors(pole,radial)
      halo.scale.setScalar(Math.sqrt(Math.max(.01,1-ratio*ratio)))
    }
  }
}
