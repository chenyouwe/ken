import * as T from 'three'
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
  const geometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3)).setIndex(indices)
  const geometryVS=`varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
  const fs=`
    varying vec2 q;uniform float radius,clock,focusGate,fade;
    void main(){
      float r=length(q)-radius;
      float a=atan(q.y,q.x)/6.2831853;
      if(r<-1.){
        float tick=smoothstep(.24,.26,abs(fract(a*4.+.5)-.5));
        gl_FragColor=vec4(.98,.86,.55,.55*tick*focusGate*fade);return;
      }
      float dash=step(.42,fract(a*24.-clock*.8));
      float d=abs(r);
      float rim=1.-smoothstep(.035,.09,d);
      float glow=pow(max(0.,1.-d*1.97),3.);
      float fins=step(.16,r)*step(r,.26)*dash;
      vec3 c=mix(vec3(.19,.62,1.),vec3(.23,.98,.93),focusGate);
      gl_FragColor=vec4(c+vec3(.48)*rim,(rim+.64*glow+fins)*(.18+focusGate*.72)*fade);
    }`
  const rings=Array.from({length:3},()=>{
    const m=new T.Mesh(geometry,new T.ShaderMaterial({vertexShader:geometryVS,fragmentShader:fs,uniforms:{radius:{value:GATE},clock:{value:0},focusGate:{value:0},fade:{value:1}},
      side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
    m.material.forceSinglePass=true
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
      ring.rotation.set(k*Math.PI/2,0,-k*Math.atan2(g.nx,g.ny),'ZYX')
      ring.scale.setScalar(1+age*1.9)
      const u=ring.material.uniforms
      u.clock.value=t;u.focusGate.value=Number(i<=c.progress);u.fade.value=1-age/.34
    }
  }
}
