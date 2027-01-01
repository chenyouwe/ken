import * as G from '../render/index.js'
import {seeded,tau} from '../machinery.js'
import {lighting,lightGLSL} from './illumination.js'
import {imageTexture} from './textures.js'

// The star lives in the sky shader. Its disc and halo use the same direction
// as highlights on the player's hull, ice, creatures and the planetary limb.
const vertexShader=`
varying vec3 local;
void main(){
  local=position;
  gl_Position=projection*worldView*vec4(position,1.);
}`
const skyShader=lightGLSL+`
varying vec3 local;
uniform sampler2D pano;
uniform float flare,zone;
uniform vec3 skyTint,under,yaw;
void main(){
  vec3 d=normalize(local),q=d;
  q.yz=mat2(yaw.y,yaw.z,-yaw.z,yaw.y)*q.yz;
  vec2 uv=vec2(fract(yaw.x+atan(q.x,q.y)*.15915494),.5+asin(clamp(q.z,-1.,1.))*.31830989);
  vec3 dust=texture2D(pano,uv).rgb;
  float wrap=smoothstep(.0,.034,min(uv.x,1.-uv.x));
  vec3 fog=mix(dust,vec3(dot(dust,vec3(.32,.55,.13))),zone>2.5?.72:.19)*skyTint;
  vec3 sky=under+fog*wrap;
  float d2=max(0.,2.-2.*dot(d,keyDir)),r=sqrt(d2);
  float glow=.00148/(.00195+d2);
  float core=1.-smoothstep(.010,.012,r);
  float streak=exp(-abs(d.z-keyDir.z)*632.)*glow;
  float haze=.015/(.03+d2);
  sky+=(keyLight*(.52*glow+.35*haze+1.21*streak)+core*vec3(1.6))*(zone>2.5?.23:1.);
  sky+=vec3(.15,.018,.01)*flare;
  gl_FragColor=vec4(sky,1.);
}`
const worldVertex=`
varying vec3 normalW,eye;
varying vec2 mapUV;
void main(){
  mapUV=uv;
  normalW=mat3(world)*normal;
  vec4 w=world*vec4(position,1.);
  eye=cameraPosition-w.xyz;
  gl_Position=projection*view*w;
}`
// Two frequencies of one atlas supply the low relief and cloud field.
// Moving the cloud plane independently keeps shadows anchored to its folds.
const surface=lightGLSL+`
uniform sampler2D topo;
uniform float spin,zone;
varying vec3 normalW,eye;
varying vec2 mapUV;
float luma(vec3 c){return dot(c,vec3(.28,.59,.13));}
void main(){
  vec3 n=normalize(normalW),v=normalize(eye);
  float mu=dot(n,keyDir),rim=1.-clamp(dot(n,v),0.,1.);
  float day=smoothstep(-.29,.24,mu);
  float reflected=max(.0,dot(n,normalize(vec3(-.72,-.61,.65))));
  vec2 st=vec2(fract(mapUV.x+spin),mapUV.y);
  vec3 land=texture2D(topo,st,.45).rgb;
  float h=luma(land);
  vec2 uv=vec2(fract(st.x*2.-spin*.24+.17),.09+st.y*.82);
  vec3 curl=texture2D(topo,uv,1.28).rgb;
  float f=luma(curl);
  vec3 terrain=land,air=vec3(.18,.57,1.25),fire=vec3(0.);
  float water=0.;
  if(zone<.5){
    water=smoothstep(.06,.24,land.b-land.r);
    float cloud=smoothstep(.41,.88,f)*.82;
    terrain=mix(land*vec3(.86,.94,1.),vec3(.92,.97,1.),cloud);
    float light=pow(max(.0,dot(reflect(-keyDir,n),v)),44.);
    fire=light*(1.-cloud)*water*vec3(.79,.81,.79);
    fire+=vec3(.96,.52,.21)*(1.-day)*smoothstep(.64,.76,f)*.19*(1.-water);
  }else if(zone<1.5){
    float latitude=st.y+.019*(h-.4)+.006*(f-.31);
    float storms=.36*sin(102.*latitude)+.11*sin(378.*latitude)+.49*sin(36.*latitude)+.24*sin(19.*latitude);
    terrain=mix(vec3(.07,.18,.34),vec3(.79,.94,1.),.39+.32*storms+.35*h);
    terrain+=vec3(.18,.22,.21)*f;
    terrain=mix(terrain,vec3(.71,.72,.62),.22*smoothstep(.44,.79,storms));
    air=vec3(.20,.81,1.);
  }else if(zone<2.5){
    // Molten coastlines and slower, cooler ash clouds. Filter the terminator
    // and distant lava channels to avoid a flickering horizon in motion.
    float heat=.63*h+.37*f;
    float fissure=abs(heat-.375);
    float pixel=min(.09,fwidth(heat)*.63);
    float melt=1.-smoothstep(.007,.106+pixel,fissure);
    float cloud=smoothstep(.42,.81,f);
    terrain=mix(vec3(.164,.078,.095),vec3(.58,.34,.23),h);
    fire=vec3(1.12,.39,.073)*melt*melt*(.26+.66*f)*(1.-pixel*4.);
    fire+=vec3(.48,.102,.035)*smoothstep(.11,.67,heat);
    fire=mix(fire,vec3(.21,.102,.124),cloud*.86);
    air=vec3(1.12,.35,.083);
  }else{
    float ocean=smoothstep(.09,.17,land.b-land.r);
    terrain=mix(vec3(.074,.028,.13),vec3(.34,.24,.50),h);
    fire=vec3(.30,.092,.70)*pow(f,4.)+vec3(.38,.21,.74)*(.04+.08*ocean);
    air=vec3(.58,.27,1.12);
  }
  vec3 ambient=vec3(.084,.082,.103)+skyLight*(.15+.66*reflected);
  vec3 col=terrain*(ambient+(.28+.63*max(0.,mu))*day*keyLight)+fire;
  col+=air*(.015+.045*reflected)*(.6+.4*rim);
  float terminator=1.-smoothstep(.0,.34,abs(mu));
  col+=vec3(.94,.37,.10)*terminator*.12*step(zone,.5);
  col+=air*(.28*pow(rim,2.8)+.84*pow(rim,8.))*(.18+.87*day);
  col+=keyLight*pow(rim,19.)*day*.53;
  gl_FragColor=vec4(col,1.);
}`
const rings=lightGLSL+`
uniform float zone;
varying vec3 local;
void main(){
  float r=length(local.xy),u=(r-1.19)/1.11;
  float a=.41+.09*sin(r*64.)+.09*cos(r*129.);
  a+=.085*sin(r*354.)*(1.-smoothstep(.003,.017,fwidth(r)));
  a*=smoothstep(.0,.11,u)*(1.-smoothstep(.76,1.,u));
  a*=.18+.82*smoothstep(.012,.032,abs(u-.58));
  a*=.37+.63*smoothstep(.003,.015,abs(u-.26));
  vec3 c=zone>2.5?mix(vec3(.99,.65,.41),vec3(.49,.24,1.),u):mix(vec3(.88,.97,1.),vec3(.34,.52,.67),u);
  gl_FragColor=vec4(c,a*(.25+.75*smoothstep(-.82,.35,local.x)));
}`
const atmos=`
varying vec3 local;
uniform vec3 rim;
void main(){
  float h=max(.0,length(local.xy)-.998);
  float a=.55*exp(-h*86.)+.12*exp(-h*22.);
  gl_FragColor=vec4(rim,a*(1.-smoothstep(.045,.128,h)));
}`
const zones={
  belt:[[.62,.85,1.04],[.011,.027,.063],.47,.10,0x439bff],
  frost:[[.56,.91,1.21],[.012,.032,.075],.782,.044,0x8ffaff],
  ember:[[1.44,1.14,.87],[.048,.009,.019],.51,.11,0xff5e22],
  void:[[1.04,.51,1.67],[.025,.009,.065],.64,.18,0x9860ff]
}
export function createSky(scene){
  const sky=new G.Group('firmament'),system=new G.Group('planet')
  scene.add(sky,system)
  const zone={value:0},spin={value:0},flare={value:0}
  const skyTint={value:new G.V3()},under={value:new G.V3()},yaw={value:new G.V3()},rim={value:G.rgb()}
  const skySkin=new G.Surface({name:'stellar veil',side:G.Inside,depthWrite:false,vertexShader,fragmentShader:skyShader,
    uniforms:{...lighting,pano:{value:imageTexture('veilMap')},skyTint,under,yaw,flare,zone}})
  const dome=new G.Body(G.block(440,440,440),skySkin)
  // Draw opaque surfaces first. Early depth rejection then skips the sky
  // texture and trigonometry behind the planet, hull and asteroids.
  dome.alphaIndex=1200
  const r=seeded(8021),pos=[],tint=[]
  for(let i=0;i<1900;i++){
    const z=r()*2-1,a=r()*tau,d=270*Math.sqrt(1-z*z),b=.17+r()**4*.73
    pos.push(d*Math.cos(a),d*Math.sin(a),270*z)
    tint.push(b*(i%7?.68:1),b*.88,b*(i%7?1:.59))
  }
  const stars=new G.Points(new G.Shape().channel('position',pos,3).channel('ink',tint,3),
    new G.Flat({size:1.35,sizeAttenuation:false,vertexColors:true,depthWrite:false,transparent:true,blending:G.Add}))
  stars.alphaIndex=-25
  sky.add(stars,dome)
  const topo=imageTexture('farWorld')
  topo.wrapU=G.repeat
  const planet=new G.Body(G.ball(1,56,28),new G.Surface({name:'hemispheres',uniforms:{...lighting,topo:{value:topo},spin,zone},
    vertexShader:worldVertex,fragmentShader:surface}))
  const halo=new G.Body(G.annulus(.978,1.13,128),new G.Surface({uniforms:{rim},vertexShader,fragmentShader:atmos,
    depthWrite:false,transparent:true,blending:G.Add}))
  const band=new G.Body(G.annulus(1.19,2.30,128),new G.Surface({uniforms:{zone},vertexShader,fragmentShader:rings,
    side:G.Both,depthWrite:false,transparent:true}))
  system.add(planet,halo,band)
  const radial=new G.V3(),pole=new G.V3(0,0,1),far=new G.V3(),low=new G.V3()
  let tilt=0,offset=0
  return {
    settle(id){
      const [tint,base,azimuth,height,edge]=zones[id]
      skyTint.value.set(...tint)
      under.value.set(...base)
      offset=azimuth;tilt=height
      zone.value=Object.keys(zones).indexOf(id)
      skySkin.replaceMap('pano',imageTexture(zone.value<2?'veilMap':'cinderMap'))
      rim.value.copyFrom(G.rgb(edge))
      band.visible=id==='frost'||id==='void'
      band.angles(id==='frost'?.10:-.43,.35,-.19)
    },
    update(camera,k,t,flash,eco,catalogue=false){
      stars.shape.setDrawRange(0,eco?760:1900)
      sky.position.copyFrom(camera.position)
      const a=(1.-k)*1.16+tilt
      yaw.value.set(offset,Math.cos(a),Math.sin(a))
      flare.value=flash
      spin.value=.117+t*.00068
      const side=zone.value===2?1:-1
      low.set(18*side,28,-102)
      if(catalogue)far.set((camera.aspect<1?44:87)*side,134,-91)
      else far.set((camera.aspect<1?35:53)*side,134,-55)
      system.position.lerpVectors(low,far,k).addScaledVector(camera.position,.67+.24*k)
      system.scaling.setAll((26+22*k)*(band.visible?.77:1)*(catalogue?.73:1))
      planet.angles(1.19+.52*k,.29,.24)
      radial.subVectors(camera.position,system.position)
      const ratio=system.scaling.x/radial.length()
      radial.normalize()
      halo.position.copyFrom(radial).scaleInPlace(ratio)
      G.Quaternion.FromUnitVectorsToRef(pole,radial,halo.orientation)
      halo.scaling.setAll(Math.sqrt(Math.max(.01,1-ratio*ratio)))
    }
  }
}
