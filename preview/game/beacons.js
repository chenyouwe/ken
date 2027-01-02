import * as G from '../render/index.js'
import {GATE,CENTRE} from './contracts.js'

// A luminous solid core and a soft ribbon are shaded in the same annulus.
// They pivot into chart coordinates as flight altitude folds away.
export function createBeacons(scene){
  // Two narrow strips leave the space between them empty. The smaller,
  // dashed guide shows the precision bonus at the actual depth of the gate.
  const pos=[],indices=[]
  function strip(r,w,n){
    const offset=pos.length/3
    for(let i=0;i<=n;i++){
      const a=i*Math.PI*2/n,k=offset+i*2
      for(const d of [r-w,r+w])pos.push(Math.cos(a)*d,Math.sin(a)*d,0)
      if(i<n)indices.push(k,k+1,k+2,k+1,k+2,k+3)
    }
  }
  strip(GATE,.52,80);strip(CENTRE,.064,40)
  const geometry=new G.Shape().setAttribute('position',new G.Stream(pos,3)).setIndex(indices)
  const geometryVS=`varying vec2 q;void main(){q=position.xy;gl_Position=projection*worldView*vec4(position,1.);}`
  const fs=`
    varying vec2 q;uniform float radius,clock,focusGate,fade;
    void main(){
      float r=length(q)-radius;
      float a=atan(q.y,q.x)/6.2831853;
      if(r<-1.){
        float tick=smoothstep(.24,.26,abs(fract(a*4.+.5)-.5));
        gl_FragColor=vec4(.98,.86,.55,.55*tick*focusGate*fade);return;
      }
      float dash=fract(a*24.-clock*.47);
      float d=abs(r),px=min(.11,fwidth(r)*.53);
      float rim=1.-smoothstep(.02,.072+px,d);
      float glow=pow(max(0.,1.-d*1.97),3.);
      float fins=(1.-smoothstep(.011,.048+px,abs(r-.19)))*smoothstep(.33,.44,dash);
      float tick=(1.-smoothstep(.012,.05,abs(fract(a*8.+.5)-.5)))*(1.-smoothstep(.09,.25,abs(r-.16)));
      vec3 c=mix(vec3(.23,.54,1.),vec3(.16,.83,.92),focusGate);
      gl_FragColor=vec4(c+vec3(.56)*rim,(rim+.52*glow+fins*.71+tick*.84)*(.23+focusGate*.65)*fade);
    }`
  const rings=Array.from({length:3},()=>{
    const m=new G.Body(geometry,new G.Surface({vertexShader:geometryVS,fragmentShader:fs,uniforms:{radius:{value:GATE},clock:{value:0},focusGate:{value:0},fade:{value:1}},
      side:G.Both,transparent:true,depthWrite:false,blending:G.Add}))
    scene.add(m);return m
  })
  return (v,k,t)=>{
    const c=v.contract
    for(let i=0;i<rings.length;i++){
      const ring=rings[i],g=c?.gates?.[i]
      const age=g?.passed==null?0:t-g.passed
      ring.visible=!!g&&age<.34
      if(!ring.visible)continue
      ring.position.set(g.x,g.y,g.z)
      ring.angles(k*Math.PI/2,0,-k*Math.atan2(g.nx,g.ny))
      ring.scaling.setAll(1+age*1.9)
      const u=ring.surface.uniforms
      u.clock.value=t;u.focusGate.value=Number(i<=c.progress);u.fade.value=1-age/.34
    }
  }
}
