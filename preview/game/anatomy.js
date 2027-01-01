// Parametric anatomy baked once for every visible species / detail level.
// Skin patches, bones, antennae and tentacles all share the same vertex
// format. Angles are in radians, the mouth is toward +X, dorsal is +Z.
const tau=2*Math.PI,sin=Math.sin,cos=Math.cos,pow=Math.pow
const clamp=n=>Math.min(1,Math.max(0,n))
const mix=(a,b,k)=>a+(b-a)*k
const norm=([x,y,z])=>{const d=Math.hypot(x,y,z)||1;return [x/d,y/d,z/d]}
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
export const hues={
  mite:0xff518e,jelly:0x53dcff,whale:0x36caff,leviathan:0xff663e,
  icebee:0x94f8ff,manta:0x41ffe3,wyrm:0x88e7ff,newt:0xff6023,phoenix:0xffae35,
  colossus:0xff4a0e,phantom:0xc876ff,lantern:0xffbd61,eye:0xb171ff
}

// Interpolate the station widths with a cubic spline. A broad animal head
// and a delicate trailing tail can use independent widths, heights and lift.
function spline(stations,t){
  const n=stations.length-1,u=clamp(t)*n,i=Math.min(n-1,Math.floor(u)),k=u-i
  const a=stations[Math.max(0,i-1)],b=stations[i],c=stations[i+1],d=stations[Math.min(n,i+2)]
  return b.map((v,j)=>v+.5*k*(c[j]-a[j]+k*(2*a[j]-5*v+4*c[j]-d[j]+k*(3*(v-c[j])+d[j]-a[j]))))
}
function mesh(){
  return {positions:[],uv:[],pigment:[],motion:[],indices:[],join:[]}
}
export function anatomy(kind,near=true){
  const body=mesh(),veil=mesh(),lit=hues[kind],sides=[-1,1]
  const res=(a,min=2)=>Math.max(min,Math.round(a*(near?1:.41)))
  // pattern is encoded in integer bands of the second texture coordinate.
  // 0 hide, 1 scales, 2 rays, 3 gelatin, 4 eye, 5 lava, 6 gill, 7 pupil, 8 core.
  function patch(cols,rows,color,emit,at,pattern=0,soft=false,wrap=false){
    const g=soft?veil:body,base=g.positions.length/3
    for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
      const u=i/cols,v=j/rows,f=at(u,v),[x,y,z]=f
      const tint=typeof color==='function'?color(u,v):color
      const k=base+i*(rows+1)+j
      g.positions.push(x,y,z)
      g.pigment.push((tint>>16)/255,(tint>>8&255)/255,(tint&255)/255,typeof emit==='function'?emit(u,v):emit)
      g.uv.push(u,2*pattern+v)
      g.motion.push(...(f[3]??motion(x,y,z)))
      if(i&&j)g.indices.push(k-rows-2,k-rows-1,k,k-rows-2,k,k-1)
      if(wrap&&j===rows)g.join.push(k-rows,k)
    }
  }
  function oval(x,y,z,a,b,c,color,emit=0,pattern=0,soft=false,quality=1){
    patch(res(7*quality,quality<=.5?2:3),res(10*quality,quality<=.5?4:5),color,emit,(u,v)=>{
      const q=Math.PI*(u-.5),r=Math.max(.007,cos(q))
      return [x+a*sin(q),y+b*r*cos(v*tau),z+c*r*sin(v*tau)]
    },pattern,soft,true)
  }
  // Parallel rings sampled along a centre line, for continuous claws and
  // filaments. Propagation delay and oscillation can follow an entire limb.
  function tendril(stations,r,end,color,emit=0,steps=8,custom=null,pattern=0){
    const n=res(steps,3),rings=[]
    const ref=stations[0],tip=stations.at(-1)
    const axis=Math.abs(tip[2]-ref[2])>Math.hypot(tip[0]-ref[0],tip[1]-ref[1])?[0,1,0]:[0,0,1]
    for(let i=0;i<=n;i++){
      const u=i/n,p=spline(stations,u),a=spline(stations,u-.006),b=spline(stations,u+.006)
      const t=norm(b.map((v,j)=>v-a[j])),right=norm(cross(axis,t)),normal=norm(cross(t,right))
      rings.push({p,right,normal})
    }
    patch(n,near?(r>.08?7:4):3,color,emit,(u,v)=>{
      const {p,right,normal}=rings[Math.round(u*n)],size=mix(r,end,u)
      const xyz=p.map((a,i)=>a+size*(cos(v*tau)*right[i]+sin(v*tau)*normal[i]))
      if(custom)xyz.push(custom(u,p))
      return xyz
    },pattern,false,true)
  }
  function spindle(profile,skin,pattern,ripple=0){
    patch(res(32,10),res(22,8),skin,0,(u,v)=>{
      const [x,w,h,z]=spline(profile,u),a=v*tau
      const k=1+ripple*(.55*cos(a*8)+.45*cos(u*52+a*2))
      return [x,cos(a)*Math.max(.01,w)*k,z+sin(a)*Math.max(.01,h)*k]
    },pattern,false,true)
  }
  function eyes(x,y,z,r,glow=lit){
    for(const side of sides){
      oval(x,side*y,z,r*1.3,r,r,0x050d21)
      oval(x+r*.31,side*(y+r*.46),z+r*.12,r,r*.7,r*.78,glow,1.12)
      if(near)oval(x+r*.82,side*(y+r*.92),z+r*.31,r*.33,r*.26,r*.46,0xfaffff,1.1)
    }
  }
  function fin(side,start,end,width,shade=lit,scale=1){
    patch(res(13,5),res(7,3),shade,(u,v)=>.12+.44*pow(u,3)+.16*v,(u,v)=>{
      const x=mix(start[0],end[0],u)-width*(v-.12)*pow(Math.max(0,1-u),.58)
      const y=side*(mix(start[1],end[1],u)+sin(u*Math.PI)*.12*scale)
      const z=mix(start[2],end[2],u)+scale*(.075*sin(v*Math.PI)-.16*sin(u*Math.PI)+.031*cos(v*31)*u)
      return [x,y,z]
    },2,true)
  }

  function motion(x,y,z){
    const a=Math.abs(y)
    if(kind==='whale'){
      const aft=clamp((.9-x)/7.4),tip=clamp((a-.94)/2.05)
      return [aft*4.1+.7*tip,.42*aft*aft,1.12*aft*aft+.58*tip*tip,.015]
    }
    if(kind==='manta'||kind==='phoenix'||kind==='phantom'||kind==='icebee'){
      const m=kind==='manta',b=kind==='icebee',p=kind==='phantom'
      const wing=clamp((a-.22)/(b?.99:p?1.58:2.92)),tail=clamp((-x-.83)/2.8)
      return [wing*1.91-x*.65,tail*tail*.45,wing*wing*(b?.52:p?.89:1.32)+.31*tail*tail,.024]
    }
    if(kind==='wyrm'||kind==='leviathan'||kind==='newt'){
      const l=kind==='newt',t=clamp((1.18-x)/(l?3.7:9.4))
      return [t*5.6,t*t*(l?.76:2.25),t*t*(l?.13:.41)+.036,.015]
    }
    if(kind==='mite')return [x*5,a*a*.116,a*a*.19,.04]
    if(kind==='eye'||kind==='colossus'){
      const r=Math.hypot(x,y)
      return [r-atan(x,y),0,clamp(r-1.76)*.23,.022]
    }
    return [0,0,.055,.02]
  }
  function atan(x,y){return Math.atan2(y,x)*2}

  if(kind==='whale'||kind==='wyrm'||kind==='leviathan'){
    const whale=kind==='whale',cold=kind==='wyrm',hide=whale?0x24446a:cold?0x649ac1:0x532739
    const dorsal=whale?0x416796:cold?0x99d3ec:0xad4838
    const belly=whale?0x89bcce:cold?0xcde3e9:0x986449
    const profile=whale?
      [[-6.8,.075,.1,.14],[-5.72,.29,.28,.08],[-4.54,.45,.45,.18],[-3.06,.96,.78,.13],[-1.65,1.24,1.,.03],[-.29,1.22,.96,-.04],[.88,.75,.61,-.12],[1.38,.016,.018,-.12]]:
      [[-8.7,.025,.03,.28],[-7.23,.22,.24,.26],[-5.93,.37,.42,.19],[-4.71,.57,.62,.17],[-3.45,.91,.76,.08],[-2.17,1.18,.99,.01],[-.95,1.37,1.08,.04],[.18,1.16,.89,.04],[1.17,.81,.54,-.13],[1.63,.01,.02,-.14]]
    spindle(profile,(_,v)=>sin(v*tau)<-.38?belly:hide,whale?1:5,whale?.016:.057)
    for(const side of sides){
      fin(side,[-.67,.84,.04],[-3.45,whale?3.36:3.04,.02],1.29,dorsal,1.63)
      tendril([[-.61,side*.9,.13],[-1.18,side*1.8,.01],[-2.63,side*2.88,-.01],[-3.48,side*3.36,.055]],.107,.009,dorsal,.13,12)
      if(whale){
        fin(side,[-5.75,.02,.14],[-7.07,1.85,.21],1.13,0x407eac,1.23)
        tendril([[.96,side*.34,-.24],[.58,side*.92,-.3],[-.21,side*1.15,-.4],[-1.05,side*1.17,-.35]],.054,.025,0x121937,0,12)
        if(near)for(let g=0;g<5;g++){
          const x=.61-.21*g,y=.82+.075*g
          tendril([[x,side*y,-.11],[x-.095,side*(y+.052),-.25],[x-.35,side*(y-.1),-.67]],.026,.012,0x70daea,.6,6)
        }
      }else{
        for(let i=0;i<5;i++){
          const x=-.64-i*1.18,w=1.26-i*.175
          fin(side,[x,w*.69,.22],[x-1.9,w*1.98,.57],.83,dorsal)
          tendril([[x,side*w*.8,.14],[x-.53,side*w*1.39,.5],[x-1.71,side*w*1.86,.63]],.21,.012,dorsal,.2,8)
        }
        tendril([[.56,side*.65,.21],[1.42,side*.92,.03],[2.13,side*.71,-.22],[2.31,side*.48,-.41]],.23,.008,cold?0x9ef4ff:0xffcfab,.21,11)
        tendril([[.2,side*.8,.26],[-.75,side*1.16,1.1],[-2.03,side*1.41,1.91]],.28,.01,dorsal,.28,9)
        tendril([[1.52,side*.2,-.18],[1.28,side*.73,-.27],[.42,side*.98,-.29]],.087,.029,lit,1,8)
      }
      // Trails of individual chromatophores, tapering to the tail.
      for(let i=0;i<(near?17:6);i++){
        const t=.84-(i/(near?17:6))*.66,[x,w,h,z]=spline(profile,t),a=.35+.13*sin(t*22)
        const radius=(whale?.052:.085)*(.73+.29*cos(i*2.46))
        oval(x,side*w*cos(a),z+h*sin(a),radius*1.71,radius,radius,lit,.66+.32*cos(i*1.9),0,false,.5)
      }
    }
    const count=whale?2:9
    for(let i=0;i<count;i++){
      const [x,,h,z]=spline(profile,whale?.58-.09*i:.74-i*.066)
      const height=whale?.67:(1.-i*.072)*1.25
      tendril([[x,0,h+z-.2],[x-.28,0,h+z+height*.55],[x-.84,0,h+z+height]],.22,.018,dorsal,.21,7)
    }
    eyes(whale?.41:.88,whale?.96:.9,.087,whale?.104:.205)
  }
  if(kind==='jelly'||kind==='lantern'){
    const amber=kind==='lantern',width=amber?1.39:1.14,height=amber?1.38:.92
    const color=amber?0xffad54:0x2c90dd,pearl=amber?0xffeda4:0xb0faff
    const pulse=u=>[u*1.5,0,(.06+.18*u)*height,-.145*u]
    // Fluted bell with a doubled fringe and a translucent subumbrella.
    const bell=(u,a)=>{
      const t=.01+u*(amber?2.57:1.83)
      const r=sin(t)*width*(1+.047*cos(a*12)*u+.13*sin(t*3.1)*u)
      return [cos(a)*r,sin(a)*r,cos(t)*height+.28+.079*cos(a*12)*u*u,pulse(u)]
    }
    patch(res(17,8),res(60,24),color,.08,(u,v)=>bell(u,v*tau),3,true,true)
    oval(0,0,.32,.52,.52,.47,color,.41,6,false,1.5)
    oval(0,0,.45,.36,.36,.49,pearl,1.02,6)
    const n=near?12:8
    for(let i=0;i<n;i++){
      const a=i*tau/n,c=cos(a),s=sin(a)
      if(near){
        const path=Array.from({length:10},(_,j)=>bell(j/9,a).slice(0,3))
        tendril(path,.009,.016,pearl,.51,13,pulse)
      }
      const [x,y,h]=bell(1,a),root=Math.hypot(x,y)
      const len=(i%3===0?2.28:1.51)+.31*sin(a*4+.32)
      const path=[]
      for(let j=0;j<=10;j++){
        const u=j/10,b=a+.28*sin(u*6+a)*u+.73*u*u
        const r=root+(.26*sin(7*u+a)+.39)*u+.19*sin(u*3.14)
        path.push([r*cos(b)-.46*u*u,r*sin(b),h-u*len])
      }
      const flow=u=>[1.5+u*4.5,.21*u*u,.24*height*(1-u)+.32*u*u,-.145+.233*u]
      tendril(path,i%2?.031:.05,.003,i%2?color:pearl,.21,17,flow,6)
      if(near&&i%2===1){
        const strand=path.map(([x,y,z],j)=>[x+.11*j/10*sin(j),y-.12*j/10*cos(j),z-.048*j])
        tendril(strand,.014,.002,pearl,.54,16,flow,6)
      }
      if(i%2===0)oval(.41*c,.41*s,.68,.124,.117,.26,pearl,.82,0,false,.5)
    }
    if(amber)for(let i=0;i<7;i++){
      const a=i*tau/7,c=cos(a),s=sin(a)
      tendril([[.55*c,.55*s,.14],[1.36*c,1.36*s,.36],[1.93*c,1.93*s,.39]],.034,.025,0xe77a31,.53)
      oval(1.93*c,1.93*s,.39,.21,.21,.26,0xe79446,.73,6)
    }
  }
  if(kind==='manta'||kind==='phantom'){
    const ghost=kind==='phantom',r=ghost?.56:1,base=ghost?0x352369:0x165879,tip=ghost?0xd693ff:0x88fdee
    const shape=[[-2,.06,.04,0],[-1,.39,.19,.01],[-.11,.63,.34,.035],[.89,.69,.29,.022],[1.33,.47,.15,.02],[1.53,.02,.01,0]]
    spindle(shape.map(row=>row.map(x=>x*r)),base,1)
    for(const side of sides){
      // A swept elliptical leading edge with soft rays and scalloped tips.
      function point(u,v){
        const a=1.25-1.51*u+.36*sin(u*3.14),b=-1.54+1.09*u-.24*sin(u*5.8)
        const x=mix(a,b,v),y=side*(.21+u*3.2)
        const z=.046+.13*sin(v*Math.PI)*sin(u*3.14)-.42*sin(u*4.)+.035*cos(34*v)*u
        return [r*x,r*y,r*z]
      }
      patch(res(21,8),res(16,7),base,(u,v)=>.19+u*.38+.21*v,point,2,true)
      const path=v=>Array.from({length:9},(_,i)=>point(i/8,v))
      tendril(path(.018),r*.13,.009,tip,.66,16)
      if(near)for(let i=1;i<=5;i++)tendril(path(i*.18),.014,.007,tip,.41,11)
      tendril([[r*.85,r*.56*side,0],[r*1.39,r*.66*side,-r*.08],[r*1.81,r*.53*side,r*.095]],.129*r,.016,tip,.35,9)
      if(ghost)for(let j=0;j<3;j++)fin(side,[.25,.24,.04],[-1.75-j*.16,1.32-j*.28,-.06],.68,lit)
    }
    tendril([[-1.39*r,0,0],[-2.4*r,.13,0],[-3.39*r,.03,-.28],[-4.46*r,0,-.25]],.11*r,.008,tip,.72,16)
    eyes(1.16*r,.536*r,.15*r,.085*r)
  }
  if(kind==='icebee'||kind==='mite'){
    const bee=kind==='icebee',carapace=bee?0x528fc6:0x652750,edge=bee?0xb3fcff:0xe584a7
    oval(-.32,0,0,.47,.248,.238,carapace,.14,1)
    oval(.18,0,.021,.32,.268,.244,carapace,.08,1)
    oval(.48,0,.048,.207,.21,.167,0x29243d,.15,0)
    for(const side of sides){
      if(bee){
        fin(side,[.24,.07,.12],[-.21,1.29,.17],.37,edge,.43)
        fin(side,[-.076,.09,.09],[-.78,.97,.11],.35,0x65e1ff,.32)
      }
      const count=near?4:3
      for(let i=0;i<count;i++){
        const t=i/(count-1),x=.37-.79*t,d=bee?.53:.83
        const path=[[x,side*.13,-.04],[x+.07,side*d*.67,.096],[x+.02,side*d,.03],[x-.19,side*d*1.06,-.29]]
        tendril(path,.063,.009,i===0?edge:carapace,.31,6)
        if(near&&!bee)tendril([[x,side*.12,.12],[x-.14,side*.27,.31],[x-.38,side*.34,.43]],.1,.006,lit,.56,4)
      }
      tendril([[.54,side*.076,.1],[.78,side*.19,.19],[.88,side*.29,.26]],.034,.008,lit,.8,5)
    }
    eyes(.55,.166,.105,.071)
    oval(-.62,0,.034,.226,.186,.17,lit,.91,6)
  }
  if(kind==='newt'){
    const base=0x643334
    spindle([[-2.63,.012,.01,.28],[-1.92,.116,.13,.08],[-1.16,.22,.22,.03],[-.52,.44,.39,.02],[.22,.43,.4,0],[.83,.52,.31,.04],[1.35,.04,.02,0]],base,5,.036)
    for(const side of sides){
      for(const x of [-.5,.51]){
        tendril([[x,side*.27,.01],[x-.17,side*.69,.05],[x+.095,side*.88,-.18]],.159,.078,base,.17,7)
        for(let i=-1;i<=1;i++)tendril([[x+.078,side*.84,-.17],[x+.06+.16*i,side*1.09,-.193]],.052,.016,lit,.63,3)
      }
      for(let i=0;i<4;i++){
        const x=.48-.15*i
        tendril([[x,side*.33,.21],[x-.14,side*.56,.39],[x-.26,side*.67,.68-.079*i]],.081,.006,lit,.91,6)
      }
    }
    for(let i=0;i<6;i++)oval(.16-.28*i,0,.38-.064*i,.219,.093,.094,lit,.91,0,false,.5)
    oval(1.21,0,-.034,.16,.24,.055,lit,1.)
    eyes(.966,.381,.14,.089,0xffca65)
  }
  if(kind==='phoenix'){
    spindle([[-1.32,.04,.03,.024],[-.67,.26,.19,.02],[-.11,.38,.31,.043],[.62,.264,.24,.14],[.95,.181,.176,.31],[1.31,.02,.033,.28]],0xdd6a2b,1)
    for(const side of sides){
      const count=near?11:7
      fin(side,[.64,.13,0],[-.24,2.45,.32],1.45,0xff7913)
      for(let i=0;i<count;i++){
        const t=i/(count-1),x=.46-t
        fin(side,[x,.24,.12],[-.24-2.35*t,3.22-1.41*t*t,.36-.57*t],.43,
          i%3===0?0xffdf7e:t<.6?0xff9c31:0xfd4526,.43)
      }
      tendril([[.82,side*.11,.35],[.51,side*.12,.53],[.19,side*.09,.64]],.069,.01,lit,.91,7)
    }
    for(let i=-2;i<=2;i++)fin(i<0?-1:1,[-.61,.03,0],[-3.93+.53*Math.abs(i),.48*Math.abs(i),.19*sin(i)],.78,i%2?0xff571e:0xffb63d,.87)
    eyes(.99,.17,.36,.062,0xffec85)
  }
  if(kind==='colossus'||kind==='eye'){
    const eye=kind==='eye',armor=eye?0x453167:0x563636
    oval(0,0,0,1.78,1.78,1.53,armor,.056,eye?1:5,false,3)
    const n=eye?14:9
    for(let i=0;i<n;i++){
      const a=tau*i/n,c=cos(a),s=sin(a),len=i%2?3.38:3.86
      const p=(d,z,twist=0)=>[cos(a+twist)*d,sin(a+twist)*d,z]
      if(eye){
        tendril([p(1.32,-.11),p(2.01,.26),p(2.71,.47,.17),p(len,.25,.43)],.306,.021,armor,.17,12,undefined,1)
        tendril([p(1.35,.021),p(2.06,.53),p(2.67,.66,.15),p(len-.09,.29,.42)],.054,.008,lit,.92,11)
        oval(c*1.84,s*1.84,.54,.14,.14,.14,0xf8aaff,.94,0,false,.5)
      }else{
        // Floating plates with a hot interior, cleaved by the active core.
        const d=2.1+.21*sin(i*4.3),z=sin(a*3)*.34
        const size=i%3===0?2.66:2.04+.27*cos(i*3.12)
        patch(res(14,7),res(12,6),armor,.05,(u,v)=>{
          const b=tau*v,r=pow(Math.max(.0001,sin(u*Math.PI)),.42)*(1.15-.49*u+.083*cos(b*5+u*14))
          const length=d+(u-.5)*size,w=.78*r*cos(b)+u*u*.82
          return [c*length-s*w,s*length+c*w,z+sin(b)*.93*r+.71*(u-.42)]
        },5,false,true)
        tendril([p(1.38,.91),p(2.04,1.02+z,.08),p(d+size*.45,.44+z,.2)],.052,.007,lit,.97,11)
        tendril([p(1.63,.62,-.16),p(2.44,.77+z,-.12),p(d+size*.69,.33+z,.11)],.22,.013,armor,.06,9,null,5)
        tendril([p(1.46,1.1,.07),p(1.21,1.35,.19),p(.83,1.62,.31)],.21,.023,armor,.03,8,null,5)
      }
    }
    patch(res(12,6),res(56,28),lit,1.,(u,v)=>{
      const x=u*1.27+.001,z=1.61-.39*x*x
      return [x*cos(v*tau),x*sin(v*tau),z]
    },eye?4:8,false,true)
    if(eye)patch(res(4),res(32,16),0x06021c,0.,(u,v)=>{
      const x=u*.54+.001
      return [.62*x*cos(v*tau),x*sin(v*tau),1.67-.3*x*x]
    },7,false,true)
  }
  return {body,veil}
}
