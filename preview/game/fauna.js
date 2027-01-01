import * as G from '../render/index.js'
import {anatomy,hues} from './anatomy.js'
import {imageTexture} from './textures.js'
import {beasts} from './sectors.js'
import {lighting,lightGLSL} from './illumination.js'

const vertexShader=`
attribute vec4 pigment,motion,life;
attribute vec3 accent;
varying vec4 color,signals;
varying vec3 n,eye,neon;
varying vec2 st;
void main(){
  mat4 basis=world*instanceMatrix;
  vec3 p=position;
  float phase=life.x-motion.x;
  vec2 wave=vec2(sin(phase),cos(phase));
  p.xy*=1.+motion.w*wave.x;
  p.y+=motion.y*wave.y;
  p.z+=motion.z*wave.x;
  // As the head steers, the spine curves along the previous course.
  // A negative sentinel below -0.52 is reserved for cloaked animals.
  float bend=life.w<-.6?0.:-life.w*smoothstep(.12,5.26,-position.x);
  float cs=cos(bend),sn=sin(bend);
  mat2 curve=mat2(cs,sn,-sn,cs);
  p.xy=curve*p.xy;
  // The mouth warms before a shot. The pupil contracts as the ring fires.
  if(uv.y>13.9&&uv.y<15.1)p.x*=1.-life.y*.74;
  vec4 w=basis*vec4(p,1.);
  eye=cameraPosition-w.xyz;
  n=mat3(basis)*vec3(curve*normal.xy,normal.z);
  color=pigment;
  signals=vec4(life.xyz,life.w<-.6?.075:1.);
  st=uv;
  neon=accent;
  gl_Position=projection*view*w;
}`
const fragmentShader=lightGLSL+`
varying vec4 color,signals;
varying vec3 n,eye,neon;
varying vec2 st;
uniform sampler2D scutes;
float line(float x,float w){return 1.-smoothstep(.0,w,abs(fract(x)-.5));}
void main(){
  vec3 N=normalize(n),V=normalize(eye);
  if(dot(N,V)<0.)N=-N;
  float edge=1.-clamp(dot(N,V),0.,1.);
  float fres=edge*edge;
  float pattern=floor(st.y*.5+.03);
  vec2 uv=vec2(st.x,st.y-pattern*2.);
  // Use mipmapped hide instead of individual scales. Also displaces the
  // fire veins, keeping them anchored to a moving animal.
  float scale=texture2D(scutes,vec2(uv.y*2.,uv.x*1.62)).g-.496;
  float phase=signals.x,charge=signals.y,hit=signals.z;
  float wave=.5+.5*cos(uv.x*14.-phase*1.56);
  float pulse=.5+.5*sin(phase-uv.x*4.1);
  float daylight=max(0.,dot(N,keyDir));
  float shine=pow(max(.0,dot(normalize(keyDir+V),N)),31.);
  vec3 base=color.rgb;
  float emission=color.a*(.72+.29*pulse+.64*charge);
  float alpha=1.;
  if(pattern>7.5){
    float heat=1.-smoothstep(.16,.92,uv.x+scale*.73+.06*cos(phase*3.+uv.y*31.416));
    vec3 ember=mix(vec3(.45,.043,.017),vec3(1.2,.53,.037),.68+scale*1.75);
    vec3 core=mix(ember,vec3(1.35,1.26,.79),heat*(.73+.16*wave)+charge*.31);
    gl_FragColor=vec4(core*(1.+.4*hit+.14*charge),1.);
    return;
  }else if(pattern>6.5){
    vec2 pupil=uv.x*vec2(cos(uv.y*6.28318),sin(uv.y*6.28318));
    float glint=1.-smoothstep(.045,.18,length(pupil-vec2(-.32,.39)));
    base=vec3(.016,.011,.047)+vec3(.79,.91,1.)*glint;
    emission+=glint*.74;
  }else if(pattern>5.5){
    emission+=.16*wave;
    base=mix(base,vec3(1.),.63*fres);
  }else if(pattern>4.5){
    float vein=sin(uv.y*37.7)+.65*sin(uv.x*33.)+.31*cos(uv.y*113.-uv.x*161.)+1.26*scale;
    float fissure=1.-smoothstep(.025,.16,abs(vein));
    base*=.72+.19*vein+scale*1.73;
    emission+=fissure*(.5+.67*wave+.68*charge);
  }else if(pattern>3.5){
    float rad=uv.x,angle=uv.y*6.28318;
    float iris=.48+.19*sin(37.*angle+rad*6.)+.18*sin(79.*angle+rad*9.)+scale*1.42;
    float band=1.-smoothstep(.66,.83,rad);
    float ring=line(rad*.81+.21,.033)+line(rad*1.51+.39,.041);
    emission=.03+.32*band+.48*iris+.76*ring+charge*.35;
    base=mix(vec3(.11,.037,.24),vec3(.59,.86,1.),iris*band);
  }else if(pattern>2.5){
    float fringe=pow(uv.x,7.);
    float ribs=line(uv.y*12.+.5,.088);
    float cells=line(uv.y*48.+.28*sin(uv.x*21.),.16)*line(uv.x*13.+.5,.36);
    alpha=.24+.6*fres+.19*ribs+.43*fringe;
    emission+=.037+.35*ribs+.28*cells+.54*fringe+.18*wave;
    base*=.88+scale;
    base=mix(base,vec3(.83,1.,.94),.43*fres+.24*wave);
  }else if(pattern>1.5){
    float veins=line(uv.y*11.+.26*sin(uv.x*5.),.11);
    float trim=pow(abs(uv.y*2.-1.),13.);
    float light=veins*.22+trim*.43;
    base=mix(base,neon,light);
    emission+=light+.29*wave;
    alpha=.62+.31*trim+.18*fres;
  }else if(pattern>.5){
    float stripe=sin(uv.x*112.+3.*sin(uv.y*25.));
    float dots=line(uv.x*34.,.18)*line(uv.y*12.+.28*sin(uv.x*16.),.17);
    base*=.96+.048*stripe+scale*2.28;
    base+=neon*pow(fres,1.4)*(.13+.24*wave);
    emission+=dots*(.51+.44*wave);
  }
  vec3 reflected=skyLight*(.29+.29*max(0.,N.z))+.19*bounce;
  vec3 lit=base*(.25+reflected+keyLight*daylight*.83);
  lit+=neon*(.18+.29*pulse)*fres+keyLight*shine*(.41+scale*1.35);
  lit+=mix(neon,base,.54)*emission;
  lit+=hit*vec3(.65,.59,.47);
  lit+=vec3(1.,.22,.052)*charge*.34;
  float fade=clamp(signals.w,0.,1.);
  // Keep the colour of very bright membranes instead of clipping to white.
  vec3 excess=max(lit-.69,vec3(0.));
  lit=min(lit,vec3(.69))+excess/(1.+excess*2.67);
  gl_FragColor=vec4(lit,clamp(alpha,0.,1.)*fade);
}`
const speeds={mite:13,jelly:2.5,whale:1.66,leviathan:2.4,icebee:25,manta:1.95,wyrm:2.7,newt:3.9,
  phoenix:3.76,colossus:1.91,phantom:5.8,lantern:1.71,eye:2.1}
const capacity=18

function skin(data,kind,material,scene){
  const {positions,indices,uv,motion,pigment,join}=data
  if(!indices.length)return
  const life=new G.Stream(new Float32Array(capacity*4),4,true)
  const accent=new G.Stream(new Float32Array(capacity*3),3,true)
  const color=G.rgb(hues[kind])
  for(let i=0;i<capacity;i++)accent.setXYZ(i,color.r,color.g,color.b)
  const g=new G.Shape().channel('position',positions,3).channel('uv',uv,2).channel('pigment',pigment,4)
    .channel('motion',motion,4).setAttribute('life',life).setAttribute('accent',accent).setIndex(indices)
  g.computeVertexNormals()
  const n=g.attributes.normal,a=new G.V3(),b=new G.V3()
  // Both sides of the UV seam have the same normal.
  for(let i=0;i<join.length;i+=2){
    a.fromBufferAttribute(n,join[i]).addInPlace(b.fromBufferAttribute(n,join[i+1])).normalize()
    n.setXYZ(join[i],a.x,a.y,a.z);n.setXYZ(join[i+1],a.x,a.y,a.z)
  }
  const m=new G.Batch(g,material,capacity)
  m.name=kind;m.isPickable=false;m.count=0
  scene.add(m)
  return m
}

// Soft light around luminous organs. One small, depth-tested batch avoids
// a full-screen bloom pass. The smaller lamps are absent in economy mode.
function lightOrgans(scene){
  const max=capacity*9
  const power=new G.Stream(new Float32Array(max*4),4,true)
  const g=G.sheet(2,2).setAttribute('radiance',power)
  const lights=new G.Batch(g,new G.Surface({name:'bioluminescence',transparent:true,
    blending:G.Add,depthWrite:false,
    vertexShader:`attribute vec4 radiance;varying vec4 tint;varying vec2 p;
    void main(){
      vec4 root=worldView*instanceMatrix[3];
      root.xy+=position.xy*instanceMatrix[0].x;
      gl_Position=projection*root;
      p=position.xy;tint=radiance;
    }`,
    fragmentShader:`varying vec4 tint;varying vec2 p;
    void main(){
      float a=max(0.,1.-dot(p,p));
      gl_FragColor=vec4(tint.rgb,a*a*a*a*tint.a);
    }`}),max)
  lights.isPickable=false;lights.alphaIndex=2;lights.count=0
  scene.add(lights)
  const pos=new G.V3(),light=new G.Pose()
  let pose,color,intensity
  function lamp(x,y,z,size,amount=1){
    if(lights.count>=max)return
    const i=lights.count++
    light.position.copyFrom(pos.set(x,y,z).transform(pose.matrix))
    light.scaling.setAll(size)
    lights.setMatrixAt(i,light.compose())
    power.setXYZW(i,color.r,color.g,color.b,amount*intensity)
  }
  const colors=Object.fromEntries(Object.entries(hues).map(([k,v])=>[k,G.rgb(v)]))
  return {
    clear(){lights.count=0},
    add(h,basis,state,f){
      pose=basis;color=colors[h]
      intensity=.74+.14*Math.sin(state.beat)+state.charge*.43
      if(h==='lantern'||h==='jelly'){
        const amber=h==='lantern'
        intensity+=Math.min(.46,(f.seen??0)*.13)
        lamp(0,0,.42,amber?2.13:1.58,.41)
        if(amber)for(let i=0;i<7;i++){
          const a=i*Math.PI*2/7
          lamp(1.93*Math.cos(a),1.93*Math.sin(a),.39,.76,.55)
        }
      }else if(h==='eye'||h==='colossus'){
        lamp(0,0,1.71,h==='eye'?1.51:2.29,h==='eye'?.14:.61)
      }else if(h==='whale'){
        lamp(.47,1.07,.14,.48,.42);lamp(.47,-1.07,.14,.48,.42)
      }else if(h==='phoenix')lamp(-1.22,0,.12,2.62,.29)
      else if(h==='newt')lamp(1.28,0,-.04,.57,.21+state.charge*.8)
      else if(h==='icebee'||h==='mite')lamp(-.62,0,.03,.72,.48)
    },
    apply(){if(lights.count)lights.instanceMatrix.needsUpdate=power.needsUpdate=true}
  }
}


export function createFauna(scene){
  const scutes=imageTexture('scaleMap')
  scutes.wrapU=scutes.wrapV=G.mirror
  const params={vertexShader,fragmentShader,side:G.Both,uniforms:{...lighting,scutes:{value:scutes}}}
  const body=new G.Surface({...params,name:'chromatophores'})
  const veil=new G.Surface({...params,name:'membrane',transparent:true,depthWrite:false})
  const organs=lightOrgans(scene)
  const pools=new Map(),states=new Map(),rings=[]
  const pose=new G.Pose(),bounds=new G.Bounds()
  let ringCount=0
  function pool(kind,near){
    const key=kind+(near?'+':'-')
    if(!pools.has(key)){
      const geometry=anatomy(kind,near)
      pools.set(key,[skin(geometry.body,kind,body,scene),skin(geometry.veil,kind,veil,scene)].filter(Boolean))
    }
    return pools.get(key)
  }
  function clear(){
    states.clear();organs.clear()
    for(const pair of pools.values())for(const m of pair)m.count=0
    for(const ring of rings)ring.visible=false
  }
  function trace(f){
    if(!rings[ringCount]){
      const ring=new G.Body(G.annulus(7.89,8,80),new G.Flat({color:0x85efff,transparent:true,
        opacity:.24,depthWrite:false,side:G.Both}))
      rings.push(ring);scene.add(ring)
    }
    const ring=rings[ringCount++]
    ring.visible=true
    ring.position.set(f.x,f.y,f.z)
    ring.shape.setDrawRange(0,f.seen?Math.ceil(80*Math.min(1,f.seen/(f.listen??4)))*6:Infinity)
    ring.surface.opacity=f.seen?.84:.22
  }
  function update(v,camera,k,dt,eco,calm,clip,inspect=false){
    ringCount=0;organs.clear()
    for(const pair of pools.values())for(const m of pair)m.count=0
    for(const f of v.foes){
      const b=beasts[f.kind]
      if(!b)continue
      if(b.calm&&!f.done&&k<.5)trace(f)
      const h=f.kind
      let state=states.get(f.id)
      if(!state){
        state={bend:0,beat:f.phase,turn:f.turn,hp:f.hp,flash:0,charge:0,near:false}
        states.set(f.id,state)
      }
      const warming=f.warn?1.:f.charge?.61:h==='newt'&&f.awake?G.clamp(1-(f.wait??2),0,1):0.
      state.charge+=(warming-state.charge)*(1-Math.exp(-dt*9))
      state.flash=f.hp<state.hp?.68:Math.max(0,state.flash-dt*4.5)
      state.hp=f.hp
      state.beat+=dt*speeds[h]*(f.charge?2.9:f.awake?1.3:b.boss?.48:1)*(calm?.64:1)
      const turn=f.turn-state.turn
      const steering=Math.atan2(Math.sin(turn),Math.cos(turn))
      state.turn+=steering*(1-Math.exp(-dt*(f.charge?21:9)))
      state.bend+=(G.clamp(steering*1.41,-.52,.52)-state.bend)*(1-Math.exp(-dt*6))
      const depth=(h==='manta'||h==='whale')?1.5*(1-k):0
      pose.position.set(f.x,f.y,f.z-depth+.052*Math.sin(state.beat*.51)*k)
      const radial=h==='eye'||h==='colossus'
      const pitch=f.awake&&k?-k*Math.atan2(v.ship.z-f.z,Math.max(1,Math.hypot(v.ship.x-f.x,v.ship.y-f.y))):0
      const roll=calm?0:Math.sin(state.beat*.62)*.075
      pose.angles(roll,pitch+(radial?k*Math.PI*.5:0),state.turn)
      // The hit point lies near the head. Centre the culling sphere halfway
      // down the spine, leaving room for the moving tail and trailing fins.
      const center=bounds.center,whale=h==='whale',dragon=h==='leviathan'||h==='wyrm'
      if(whale||dragon)center.set(whale?-2.8:-3.28,0,.17).applyQuaternion(pose.orientation).addInPlace(pose.position)
      else center.copyFrom(pose.position)
      bounds.radius=whale?5.42:dragon?6.78:radial?4.3:h==='phantom'?2.92:h==='newt'?3.:h==='manta'?4.83:h==='phoenix'?4.5:b.size*2.1
      if(!clip.intersectsSphere(bounds))continue
      const distance=Math.max(1,camera.position.distanceTo(center))
      const fraction=b.size*camera.lens.m[5]/distance
      // Hysteresis avoids swapping detail levels repeatedly during a turn.
      state.near=inspect||!eco&&k>.42&&fraction>(state.near?.217:.272)
      pose.compose()
      const flexible=whale||dragon||h==='newt'||h==='manta'
      if(!eco&&state.near&&!f.hidden)organs.add(h,pose,state,f)
      for(const m of pool(h,state.near)){
        if(f.hidden&&m.surface===body)continue
        const i=m.count++
        m.setMatrixAt(i,pose.matrix)
        m.shape.attributes.life.setXYZW(i,state.beat,state.charge,calm?0:state.flash,f.hidden?-1:flexible&&!calm?state.bend:0)
      }
    }
    organs.apply()
    for(let i=ringCount;i<rings.length;i++)rings[i].visible=false
    for(const pair of pools.values())for(const m of pair)if(m.count){
      m.instanceMatrix.needsUpdate=m.shape.attributes.life.needsUpdate=true
    }
  }
  return {update,clear}
}
