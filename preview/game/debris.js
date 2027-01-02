import * as G from '../render/index.js'
import {imageTexture} from './textures.js'
import {seeded,tau} from '../machinery.js'

import {rockData,rockLevel} from './geology.js'
import {lighting,lightGLSL} from './illumination.js'

// Continuous triplanar detail follows each spinning body, even in close-up.
const vertexShader=`
attribute vec3 geology;
varying vec3 n,eye,p,localN;
varying vec3 formation;
varying float tone;
void main(){
  mat4 basis=world*instanceMatrix;
  vec4 w=basis*vec4(position,1.);
  gl_Position=projection*view*w;
  n=mat3(basis)*normal;
  eye=cameraPosition-w.xyz;
  p=position;
  localN=normal;
  formation=geology;
  tone=fract(dot(instanceMatrix[3].xyz,vec3(.131,.187,.173)));
}`
const fragmentShader=lightGLSL+`
uniform vec3 stone;
uniform sampler2D rockTex;
uniform float zone;
varying vec3 n,eye,p,formation,localN;
varying float tone;
void main(){
  float distanceToEye=length(eye);
  vec3 N=normalize(n),V=eye/distanceToEye;
  vec3 blend=localN*localN;
  blend*=blend;
  blend/=max(.0001,blend.x+blend.y+blend.z);
  vec3 q=p*.79+tone;
  float surface=texture2D(rockTex,q.zy).r*blend.x+texture2D(rockTex,q.xz).r*blend.y+texture2D(rockTex,q.xy).r*blend.z;
  // Height derivatives are suppressed at grazing angles and on grains
  // whose entire silhouette fits into a few pixels.
  vec3 dx=dFdx(eye),dy=dFdy(eye);
  float footprint=max(length(dx),length(dy));
  vec3 gradient=normalize(dx)*dFdx(surface)+normalize(dy)*dFdy(surface);
  N=normalize(N+gradient*min(2.06,.165/max(.05,footprint)));
  float band=formation.x+.058*(surface-.5);
  float stratum=sin(band*28.)*.047+sin(band*65.)*.043;
  // Borders of competing fracture planes meet in Y junctions. Warp the
  // field with the same grain that shades the rock, so the faults follow
  // the strata and stay attached while the asteroid spins or changes LOD.
  vec3 shear=vec3(p.x+.29*p.z,p.y-.21*p.x,band*.81);
  shear+=vec3(.22,-.14,.29)*(tone-.49)+vec3(.55,.23,-.59)*formation.y;
  shear+=vec3(.13,-.21,.05)*(surface-.48);
  vec3 cell=abs(shear);
  float first=max(cell.x,max(cell.y,cell.z));
  float second=max(min(cell.x,cell.y),min(max(cell.x,cell.y),cell.z));
  float hair=abs(dot(shear,vec3(.41,.76,-.37))-.19);
  float crack=min(first-second,hair*1.8+.11*smoothstep(.24,.55,first-second));
  float width=min(.24,fwidth(crack)*.73);
  float taper=smoothstep(-.27,.18,formation.y+.61*(.52-surface));
  float density=(1.-smoothstep(.038,.16,width))*(.27+.73*taper);
  float joint=(1.-smoothstep(.007,.078+width,crack))*density;
  float vein=(1.-smoothstep(.001,.008+.024*taper+width,crack))*density;
  float ore=clamp((surface-.42)*1.72+.41,0.,1.);
  float light=max(.0,dot(N,keyDir)),up=.5+.5*N.z;
  float rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
  float fill=max(.0,dot(N,normalize(vec3(-.67,-.62,.45))));
  float shine=max(0.,dot(normalize(keyDir+V),N));
  vec3 albedo=stone*(.41+ore*1.46+stratum+.4*formation.y)*(.81+.36*tone)*(1.-.48*joint);
  vec3 emission=vec3(.0);
  if(zone<.5){
    albedo=mix(albedo,vec3(.96,.64,.27),vein*.86);
    emission=vec3(.64,.39,.12)*vein*(.29+shine);
  }else if(zone<1.5){
    float snow=smoothstep(.57,1.12,formation.z+formation.y*.5+stratum+.67*(surface-.42));
    albedo=mix(albedo*.64,vec3(.71,.88,.98)*(.51+ore*.95),snow*.74);
    emission=vec3(.19,.73,1.)*(vein*.89+joint*.25+rim*.29+pow(shine,24.)*.56);
  }else if(zone<2.5){
    emission=vec3(.92,.084,.016)*joint+vec3(1.23,.35,.031)*vein;
    emission+=vec3(1.,.86,.16)*vein*vein*vein;
  }else{
    emission=vec3(.55,.25,1.)*(.67*vein+pow(shine,47.)*.9);
  }
  vec3 bounceLight=skyLight*(.21+.40*fill+.12*up)+bounce*(.06+.14*(1.-up));
  vec3 lit=albedo*(.092+bounceLight+keyLight*(.91*light+.07))*formation.z;
  lit+=keyLight*(.11*pow(shine,13.)+.2*light*rim);
  lit+=skyLight*(rim*.19+.022*fill)+emission;
  vec3 haze=skyLight*.21;
  gl_FragColor=vec4(mix(lit,haze,.74*smoothstep(18.,87.,distanceToEye)),1.);
}`

export function createDebris(scene){
  const temp=new G.Pose(),tone=new G.V3(),offset=new G.V3(),ray=new G.V3()
  const rockTex=imageTexture('rockMap')
  rockTex.wrapU=rockTex.wrapV=G.repeat
  const zone={value:0}
  const material=new G.Surface({name:'faults and craters',uniforms:{...lighting,stone:{value:tone},rockTex:{value:rockTex},zone},vertexShader,fragmentShader})
  const types=[],layers=[]
  function batch(variant,level,size){
    const {positions,indices,geology}=rockData(variant,level)
    const data=new G.Shape().channel('position',positions,3).channel('geology',geology,3).setIndex(indices).computeVertexNormals()
    const m=new G.Batch(data,material,size)
    m.count=0;m.isPickable=false
    scene.add(m)
    return m
  }
  const lower=batch(1,1,92),outer=batch(2,0,195)
  const levels=new WeakMap()
  // Big rock meshes are created lazily. At most four close-range variants
  // share a shader and each visible bucket makes one thin-instance draw.
  function layer(id,level){
    const key=level*4+id
    if(!types[key]){
      types[key]=batch(id,level,48)
      layers.push(types[key])
    }
    return types[key]
  }
  const lowerTiles=[],outerTiles=[]
  const visible=new G.Bounds()
  function submit(mesh,tiles,frustum,step=1){
    let count=0
    for(let i=0;i<tiles.length;i+=step){
      const tile=tiles[i]
      if(frustum.intersectsSphere(tile.bounds))mesh.setMatrixAt(count++,tile.matrix)
    }
    mesh.count=count
    mesh.instanceMatrix.needsUpdate=count>0
  }
  const r=seeded(913)
  for(const m of [lower,outer])for(let i=0;i<m.instanceMatrix.count;i++){
    const a=r()*tau,d=m===lower?8+r()*49:59+r()*29
    temp.position.set(d*Math.cos(a),d*Math.sin(a),m===lower?-7-r()*18:(r()-.5)*19+Math.sin(a)*11)
    temp.angles(r()*6,r()*6,r()*6)
    temp.scaling.setAll(m===lower?.21+r()**2*1.64:.24+r()**4*2.45)
    temp.compose()
    const tiles=m===lower?lowerTiles:outerTiles
    tiles.push({matrix:temp.matrix.clone(),bounds:new G.Bounds(temp.position.clone(),temp.scaling.x*1.32)})
  }
  return {
    settle(id){
      const tones=[[.57,.48,.39],[.48,.69,.83],[.42,.29,.28],[.39,.33,.51]]
      zone.value=['belt','frost','ember','void'].indexOf(id)
      tone.set(...tones[zone.value])
    },
    update(v,camera,k,t,eco,frustum){
      lower.visible=k<.6
      outer.visible=k>.35
      if(lower.visible)submit(lower,lowerTiles,frustum,eco?2:1)
      if(outer.visible)submit(outer,outerTiles,frustum,eco?3:1)
      for(const m of layers)m.count=0
      if(k<=.3)return
      const s=v.ship
      ray.set(s.x,s.y,s.z).subtractInPlace(camera.position)
      const length=ray.length()
      ray.normalize()
      for(const o of v.rocks){
        offset.set(o.x,o.y,o.z).subtractInPlace(camera.position)
        const d=offset.dot(ray),r=o.r*1.17,r2=offset.lengthSquared()
        visible.center.set(o.x,o.y,o.z);visible.radius=r*1.1
        if(!frustum.intersectsSphere(visible)||r2<r*r)continue
        if(length>1&&d>0&&d<length&&r2-d*d<(r+.48)**2)continue
        const level=rockLevel(o.r,Math.sqrt(r2),eco,levels.get(o))
        levels.set(o,level)
        const m=layer(Math.floor(o.phase*11)%4,level)
        temp.position.set(o.x,o.y,o.z)
        temp.scaling.setAll(o.r*Math.min(1,(k-.3)*3))
        temp.angles(o.phase+t*.014,o.phase*2+t*.009,o.phase+t*(.023+.006*o.phase))
        m.setMatrixAt(m.count++,temp.compose())
      }
      for(const m of layers)m.instanceMatrix.needsUpdate=m.count>0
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
  vec3 p=position;
  p.xz=mat2(.9238795,.3826834,-.3826834,.9238795)*p.xz;
  cargo=kind;
  float end=step(.85,abs(p.y));
  if(kind>1.5){
    p.xz*=mix(1.-.36*abs(p.y),.039,end);
    p.x+=.28*p.y;
    p.z-=.16*abs(p.y);
  }else if(kind>.5){
    p.xz*=mix(1.,.71,end);
    p.y*=mix(1.27,1.,end);
  }else{
    p.xz=clamp(p.xz*1.95,-1.,1.)*mix(1.,.84,end);
    p.y*=mix(1.53,1.,end);
  }
  local=p;
  vec4 q=worldView*instanceMatrix*vec4(p,1.);
  viewPos=q.xyz;
  gl_Position=projection*q;
}`
const cargoSurface=`
varying float cargo;
varying vec3 local,viewPos;
void main(){
  vec3 n=normalize(cross(dFdx(viewPos),dFdy(viewPos)));
  vec3 light=normalize(vec3(.43,.86,.47)),v=normalize(-viewPos);
  float k=max(0.,dot(n,light)),rim=1.-max(.0,dot(n,v));
  float shine=pow(max(0.,dot(n,normalize(v+light))),21.);
  float y=abs(local.y),edge=min(abs(local.x),abs(local.z));
  vec3 c;
  if(cargo>1.5){
    float slice=dot(local,vec3(.32,1.,.58));
    float prism=.5+.5*cos(11.*slice+.41*cos(local.z*7.));
    c=mix(vec3(.035,.25,.23),vec3(.44,1.,.76),.24+k*.63+rim*.36);
    c*=.8+.21*prism;
    c+=vec3(.19,.42,.5)*pow(y,3.)+vec3(.21,.31,.18)*pow(prism,11.)*(1.-smoothstep(.06,.22,fwidth(slice)));
  }else if(cargo>.5){
    float strip=1.-smoothstep(.33,.46,y);
    float seal=smoothstep(.61,.69,y)*(1.-smoothstep(.73,.82,y));
    c=vec3(.13,.30,.42)*(.54+k)+vec3(.17,.62,.84)*strip;
    c+=vec3(.5,.81,1.)*(1.-smoothstep(.04,.13,y));
    c+=vec3(.28,.59,.72)*seal;
    c+=vec3(.15,.43,.81)*step(.98,y)*smoothstep(.18,.36,length(local.xz));
  }else{
    float rimPlate=max(smoothstep(.73,.87,edge),smoothstep(.76,.85,y));
    float clasp=1.-smoothstep(.06,.14,abs(edge-.51));
    float seam=1.-smoothstep(.026,.074,y);
    float band=step(.31,y)*step(y,.39);
    c=mix(vec3(.99,.62,.18),vec3(.29,.19,.15),max(rimPlate*.84,clasp))*(.7+.49*k);
    c+=vec3(1.,.79,.34)*(seam*.83+band*.52+step(.96,y)*.21);
  }
  gl_FragColor=vec4(c+.62*shine+vec3(.13,.18,.18)*rim*rim,1.);
}`
export function createCrystals(scene){
  const n=32,kind=new G.Stream(new Float32Array(n),1,true).dynamic()
  const geometry=G.cylinder(1,1,2,8,4)
  geometry.setAttribute('kind',kind)
  const core=new G.Batch(geometry,new G.Surface({extensions:{derivatives:true},vertexShader:cargoVertex,fragmentShader:cargoSurface}),n)
  const at=new G.Stream(new Float32Array(3*n),3).dynamic()
  const tint=new G.Stream(new Float32Array(3*n),3).dynamic()
  const size={value:300}
  const haze=new G.Points(new G.Shape().setAttribute('position',at).setAttribute('tint',tint),new G.Surface({
    depthWrite:false,blending:G.Add,transparent:true,uniforms:{size},
    vertexShader:`attribute vec3 tint;uniform float size;varying vec3 c;
      void main(){vec4 p=worldView*vec4(position,1.);gl_Position=projection*p;gl_PointSize=clamp(size/max(.1,-p.z),3.,210.);c=tint;}`,
    fragmentShader:`varying vec3 c;void main(){float k=max(0.,1.-length(gl_PointCoord-.5)*2.);gl_FragColor=vec4(c,k*k*k*.68);}`
  }))
  core.alwaysSelectAsActiveMesh=haze.alwaysSelectAsActiveMesh=true
  core.instanceMatrix.dynamic()
  scene.add(core,haze)
  const temp=new G.Pose(),colors={gold:G.rgb(0xffbd55),power:G.rgb(0x51d6ff),ore:G.rgb(0x52ffb0)}
  const bounds=new G.Bounds()
  bounds.radius=1.4
  return (v,camera,t,pixels,clip)=>{
    size.value=pixels*camera.lens.m[5]*1.44
    let used=0
    for(const g of v.gems){
      bounds.center.set(g.x,g.y,g.z)
      if(!clip.intersectsSphere(bounds))continue
      if(used===n)break
      const i=used++,c=colors[g.kind],mineral=g.kind==='ore',cell=g.kind==='power'
      temp.position.copyFrom(bounds.center)
      temp.angles(.86+Math.sin(g.id)*.42,t*.85+g.id,t*.57)
      const r=mineral?.265:cell?.181:.21
      temp.scaling.set(r,mineral?.69:cell?.345:r,r)
      temp.compose();core.setMatrixAt(i,temp.matrix)
      kind.setX(i,mineral?2:cell?1:0)
      at.setXYZ(i,g.x,g.y,g.z)
      const glow=.78+.17*Math.sin(t*3+g.id)
      tint.setXYZ(i,c.r*glow,c.g*glow,c.b*glow)
    }
    core.count=used
    haze.shape.setDrawRange(0,used)
    if(used)at.needsUpdate=tint.needsUpdate=core.instanceMatrix.needsUpdate=kind.needsUpdate=true
  }
}
