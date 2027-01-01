import * as T from 'three'
import {imageTexture} from './textures.js'
import {seeded,tau} from '../machinery.js'

// One draw per visible belt. Local triplanar mapping keeps the rock texture
// continuous even as individual misshapen chunks tumble past the cockpit.
const vertexShader=`
attribute float vein;
varying vec3 n,eye,p;
varying float ore;
void main(){
 vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*viewMatrix*w;
 n=mat3(modelMatrix)*mat3(instanceMatrix)*normal;
 eye=cameraPosition-w.xyz;
 p=position;
 ore=vein;
}`
const fragmentShader=`
uniform vec3 stone;
uniform sampler2D rockTex;
uniform float opacity;
varying vec3 n,eye,p;
varying float ore;
void main(){
 vec3 N=normalize(n),V=normalize(eye);

 vec3 blend=pow(abs(normalize(p)),vec3(5.));
 blend/=max(.01,blend.x+blend.y+blend.z);
 vec3 q=p*.47+.5;
 float surface=texture2D(rockTex,q.zy).r*blend.x+texture2D(rockTex,q.xz).r*blend.y+texture2D(rockTex,q.xy).r*blend.z;
 // Reuse the sampled relief as a small bump map. Screen-space tangents
 // gradually suppress the effect on subpixel rocks and around the rim.
 vec3 dx=dFdx(eye),dy=dFdy(eye);
 float footprint=max(length(dx),length(dy));
 vec3 gradient=(dx*dFdx(surface)+dy*dFdy(surface))/max(.001,footprint);
 N=normalize(N+gradient*(2.4*(1.-smoothstep(.06,.28,footprint))));
 float sun=max(.0,dot(N,normalize(vec3(.56,.34,.75))));
 float rim=pow(1.-max(dot(N,V),0.),3.);
 float fill=max(.0,dot(N,normalize(vec3(-.75,-.76,-.28))));
 float strata=.26+surface*1.92;
 vec3 c=stone*(.21+.97*sun+.25*fill)*strata*(.72+.55*ore);
 c+=vec3(.16,.29,.41)*(rim*.49+fill*.25)+vec3(.3,.22,.15)*sun*sun*ore*.44;
 gl_FragColor=vec4(mix(vec3(.023,.05,.085),c,opacity),1.);
}`
function shape(detail){
  const g=new T.IcosahedronGeometry(1,detail),p=g.attributes.position,vein=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    // Identical positions must always move together at a shared edge.
    const s=.91+.12*Math.sin(4*x+y)*Math.cos(z*5)+.08*Math.sin(y*12+x*5-z*11)+.055*Math.cos(z*23+x*22)
    p.setXYZ(i,x*s*1.05,y*s*.84,z*s*.91)
    vein.push(.5+.32*Math.sin(x*68+z*73)+.18*Math.cos(z*43+y*28))
  }
  g.computeVertexNormals()
  const normal=g.attributes.normal,a=new T.Vector3(),b=new T.Vector3()
  for(let i=0;i<normal.count;i++){
    a.fromBufferAttribute(normal,i);b.fromBufferAttribute(p,i).normalize()
    a.lerp(b,detail>0?.54:.35).normalize()
    normal.setXYZ(i,a.x,a.y,a.z)
  }
  g.setAttribute('vein',new T.Float32BufferAttribute(vein,1))
  return g
}
export function createDebris(scene){
  const temp=new T.Object3D(),tone=new T.Color(),offset=new T.Vector3(),ray=new T.Vector3()
  const rockTex=imageTexture('rockMap')
  rockTex.wrapS=rockTex.wrapT=T.RepeatWrapping
  const batch=(n,detail,opacity)=>{
    const m=new T.InstancedMesh(shape(detail),new T.ShaderMaterial({extensions:{derivatives:true},uniforms:{stone:{value:tone},rockTex:{value:rockTex},opacity:{value:opacity}},vertexShader,fragmentShader}),n)
    m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(m)
    return m
  }
  const rocks=batch(48,2,1),lower=batch(92,1,.78),belt=batch(220,0,.59)
  const lowerTiles=[],outerTiles=[]
  const visible=new T.Sphere()
  // Compact only the matrices that actually project into the current view.
  // In portrait orientation most of the field is behind or beside the pilot.
  function submit(mesh,tiles,frustum){
    let count=0
    for(const tile of tiles){
      if(!frustum.intersectsSphere(tile.bounds))continue
      mesh.setMatrixAt(count++,tile.matrix)
    }
    mesh.count=count
    mesh.instanceMatrix.needsUpdate=true
  }
  const r=seeded(913)
  for(const m of [lower,belt])for(let i=0;i<m.count;i++){
    const a=r()*tau,d=m===lower?8+r()*49:58+r()*27
    temp.position.set(d*Math.cos(a),d*Math.sin(a),m===lower?-6-r()*17:(r()-.5)*18+Math.sin(a)*10)
    temp.rotation.set(r()*6,r()*6,r()*6)
    temp.scale.setScalar(m===lower?.3+r()**2*2.1:.28+r()**4*3.2)
    temp.updateMatrix()
    const tiles=m===lower?lowerTiles:outerTiles
    tiles.push({matrix:temp.matrix.clone(),bounds:new T.Sphere(temp.position.clone(),temp.scale.x*1.28)})
  }
  return {
    settle(look){tone.setHex(look.stone[1],T.LinearSRGBColorSpace)},
    update(v,camera,k,t,eco,frustum){
      lower.visible=k<.6
      belt.visible=k>.35&&!eco
      rocks.visible=k>.3
      if(lower.visible)submit(lower,lowerTiles,frustum)
      if(belt.visible)submit(belt,outerTiles,frustum)
      if(!rocks.visible)return
      const s=v.ship
      ray.set(s.x,s.y,s.z).sub(camera.position)
      const length=ray.length()
      ray.normalize()
      let count=0
      for(const o of v.rocks){
        offset.set(o.x,o.y,o.z).sub(camera.position)
        // A chase camera may pass through a rock the ship flew around.
        // Cut just the rock that would come between the pilot and the hull.
        const d=offset.dot(ray),r=o.r*1.17
        visible.center.set(o.x,o.y,o.z);visible.radius=r*1.1
        if(!frustum.intersectsSphere(visible)||offset.lengthSq()<r*r)continue
        if(length>1&&d>0&&d<length&&offset.lengthSq()-d*d<(r+.48)**2)continue
        temp.position.set(o.x,o.y,o.z)
        temp.scale.setScalar(o.r*Math.min(1,(k-.3)*3))
        temp.rotation.set(o.phase,o.phase*2,o.phase+t*.076)
        temp.updateMatrix()
        rocks.setMatrixAt(count++,temp.matrix)
      }
      rocks.count=count;rocks.instanceMatrix.needsUpdate=true
    }
  }
}

// One shared bevelled mesh for a sealed freight box, a power cell and a
// pointed crystal. A different cross section at each end gives each supply
// a silhouette of its own, even when colour is hard to read.
const cargoVertex=`
attribute float kind;
varying float cargo;
varying vec3 local,viewPos;
void main(){
  local=position*2.;
  vec3 p=local;
  cargo=kind;
  float end=step(.65,abs(p.y));
  float radius=kind>1.5?.055:kind>.5?.61:.78;
  p.xz*=mix(1.,radius,end);
  p.y*=mix(kind>1.5?1.:kind>.5?1.95:2.2,1.,end);
  if(kind>1.5)p.x+=.32*p.y;
  vec4 q=modelViewMatrix*instanceMatrix*vec4(p,1.);
  viewPos=q.xyz;
  gl_Position=projectionMatrix*q;
}`
const cargoSurface=`
varying float cargo;
varying vec3 local,viewPos;
void main(){
  vec3 n=normalize(cross(dFdx(viewPos),dFdy(viewPos)));
  vec3 light=normalize(vec3(.43,.86,.47)),v=normalize(-viewPos);
  float k=max(0.,dot(n,light)),rim=1.-max(.0,dot(n,v));
  float shine=pow(max(0.,dot(n,normalize(v+light))),13.);
  float y=abs(local.y),edge=min(abs(local.x),abs(local.z));
  vec3 c;
  if(cargo>1.5){
    c=mix(vec3(.02,.32,.27),vec3(.46,1.,.66),.17+k*.62+rim*.52);
    c+=vec3(.27,.61,.6)*pow(y,3.)+vec3(.08,.14,.1)*step(.95,edge);
  }else if(cargo>.5){
    float strip=1.-smoothstep(.26,.43,y);
    c=vec3(.13,.3,.42)*(.4+k)+vec3(.24,.84,1.)*strip;
    c+=vec3(.62,.95,1.)*(1.-smoothstep(.04,.12,y));
    c+=vec3(.28,.59,.72)*step(.8,edge);
  }else{
    float trim=max(step(.83,edge),step(.35,y));
    c=mix(vec3(.95,.62,.15),vec3(.43,.26,.11),trim)*(.58+.56*k);
    float band=1.-smoothstep(.03,.1,y);
    c+=vec3(1.,.72,.22)*max(band,step(.93,edge)*.55);
  }
  gl_FragColor=vec4(c+.75*shine+vec3(.1,.17,.18)*rim*rim,1.);
}`
export function createCrystals(scene){
  const n=32,kind=new T.InstancedBufferAttribute(new Float32Array(n),1).setUsage(T.DynamicDrawUsage)
  const geometry=new T.BoxGeometry(1,1,1,1,3,1)
  geometry.setAttribute('kind',kind)
  const core=new T.InstancedMesh(geometry,new T.ShaderMaterial({extensions:{derivatives:true},vertexShader:cargoVertex,fragmentShader:cargoSurface}),n)
  const at=new T.BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage)
  const tint=new T.BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage)
  const size={value:300}
  const haze=new T.Points(new T.BufferGeometry().setAttribute('position',at).setAttribute('tint',tint),new T.ShaderMaterial({
    depthWrite:false,blending:T.AdditiveBlending,transparent:true,uniforms:{size},
    vertexShader:`attribute vec3 tint;uniform float size;varying vec3 c;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(size/max(.1,-p.z),3.,210.);c=tint;}`,
    fragmentShader:`varying vec3 c;void main(){float k=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(c,k*k*k*.68);}`
  }))
  core.frustumCulled=haze.frustumCulled=false
  core.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(core,haze)
  const temp=new T.Object3D(),colors={gold:new T.Color(0xffbd55),power:new T.Color(0x51d6ff),ore:new T.Color(0x52ffb0)}
  const bounds=new T.Sphere()
  bounds.radius=1.4
  return (v,camera,t,pixels,clip)=>{
    size.value=pixels*camera.projectionMatrix.elements[5]*1.44
    let used=0
    for(const g of v.gems){
      bounds.center.set(g.x,g.y,g.z)
      if(!clip.intersectsSphere(bounds))continue
      if(used===n)break
      const i=used++,c=colors[g.kind],mineral=g.kind==='ore',cell=g.kind==='power'
      temp.position.copy(bounds.center)
      temp.rotation.set(.86+Math.sin(g.id)*.42,t*.85+g.id,t*.57)
      const r=mineral?.265:cell?.181:.21
      temp.scale.set(r,mineral?.69:cell?.345:r,r)
      temp.updateMatrix();core.setMatrixAt(i,temp.matrix)
      kind.setX(i,mineral?2:cell?1:0)
      at.setXYZ(i,g.x,g.y,g.z)
      const glow=.78+.17*Math.sin(t*3+g.id)
      tint.setXYZ(i,c.r*glow,c.g*glow,c.b*glow)
    }
    core.count=used
    haze.geometry.setDrawRange(0,used)
    if(used)at.needsUpdate=tint.needsUpdate=core.instanceMatrix.needsUpdate=kind.needsUpdate=true
  }
}
