import {Parts,armor,gray,iron,dark,blue,amber,cyan,white,yellow,glow} from '../machinery.js'
// X is forward. The scout reuses the detailed corvette from craft.js.
// The concentric lip, coolant jacket and recessed core share the hull draw.
function reactor(p,x,y,z,r){
  const stack=[[1.28,.47,0x313d48],[1.08,.23,gray],[.92,.115,dark],[.78,.07,0x12c96ff]]
  for(const [radius,offset,tint] of stack)p.tube(x-r*(.67-1.4*offset),y,z,r*radius,r*offset*1.8,tint,'x',10)
  // The front faces of the cylinders need slightly different depths.
  p.tube(x-.64*r,y,z,.48*r,.08*r,cyan,'x',10)
  p.tube(x-.68*r,y,z,.28*r,.08*r,white,'x',10)
}
function bridge(p,x,z,width){
  p.hull([[x-.34,0,z,.23,.082],[x-.09,0,z+.043,width,.117],[x+.29,0,z,.18,.065]],[gray,armor,gray,iron])
  p.box(x-.33,0,z+.022,.045,.389,.058,0x307283f)
  for(const side of [-1,1]){
    p.box(x-.084,side*width,z+.026,.246,.018,.049,0x308253d,side*.08)
    p.box(x-.07,side*(width+.012),z+.027,.21,.008,.011,cyan)
    p.box(x-.303,side*.123,z+.166,.018,.023,.17,iron)
    p.box(x-.303,side*.123,z+.25,.021,.027,.025,side<0?cyan:amber)
  }
}

export function freighter(){
  const p=new Parts()
  p.hull([[-1.5,0,0,.2,.16],[-1.2,0,0,.3,.24],[-.9,0,0,.24,.2]],[iron,gray,iron,gray])
  p.box(.05,0,0,2,.16,.14,iron)
  p.hull([[.95,0,.03,.26,.2],[1.3,0,.03,.24,.2],[1.62,0,-.02,.1,.08]],[armor,gray,armor,iron])
  p.box(1.42,0,.15,.12,.3,.05,cyan)
  for(let i=0;i<4;i++)for(const y of [-1,1])for(const z of [-1,1]){
    p.box(-.62+i*.46,y*.25,z*.16,.42,.32,.28,(i+y+z)%3===0?yellow:(i+z)%2?gray:0x6b5a44)
    p.box(-.62+i*.46,y*.42,z*.16,.36,.012,.05,dark)
  }
  for(const y of [-1,1])for(const z of [-1,1]){p.tube(-1.48,y*.17,z*.1,.09,.24,dark);p.tube(-1.61,y*.17,z*.1,.065,.02,white)}
  p.box(1.1,0,.32,.03,.03,.24,gray);p.box(1.1,0,.45,.04,.04,.03,amber)
  const m=p.mesh();glow(m,[-1.72,0,0],0x7fd6ff,.8,.6,.8)
  return m
}
export function cruiser(){
  const p=new Parts()
  p.hull([[-1.7,0,0,.22,.18],[-1.3,0,0,.44,.27],[-.3,0,0,.36,.25],[.7,0,0,.26,.18],[1.9,0,-.03,.05,.05]],[armor,gray,armor,iron])
  p.hull([[-1.23,0,.224,.182,.074],[-.83,0,.291,.261,.112],[-.23,0,.235,.174,.061]],[gray,armor,gray,iron])
  bridge(p,-.695,.406,.244)
  for(const y of [-1,1]){
    p.hull([[-1.55,y*.62,-.03,.1,.1],[-.7,y*.6,-.03,.13,.12],[.25,y*.5,-.03,.04,.05]],[gray,iron,gray,iron])
    p.strut([-.9,y*.4,0],[-.9,y*.6,-.02],.14,iron,.08)
    reactor(p,-1.59,y*.62,-.03,.078)
    p.strut([-1.29,y*.596,.071],[-.28,y*.567,.067],.098,armor,.048)
    p.strut([-1.43,y*.72,-.026],[-.58,y*.72,-.026],.014,cyan,.014)
    for(let j=0;j<5;j++){
      p.box(-1.227+.136*j,y*.619,.106,.033,.19,.023,j===4?yellow:iron,y*.13)
      p.box(-1.11+.189*j,y*(.451-.016*j),.052,.129,.028,.053,blue,-y*.068)
    }
    p.strut([-.04,y*.365,.105],[1.62,y*.098,.015],.06,blue,.072)
    p.strut([-.03,y*.357,.136],[1.28,y*.148,.07],.022,yellow,.017)
    p.strut([-.22,y*.256,.178],[1.22,y*.115,.09],.095,armor,.072)
    p.box(-1.38,y*.222,.205,.28,.12,.063,iron,-.12*y)
    p.box(-.2,y*.37,.02,1.3,.012,.03,amber)
  }
  for(const [x,z] of [[.1,.27],[.62,.21],[-1.2,.31]]){p.tube(x,0,z,.13,.09,iron,'z');p.box(x,0,z+.08,.18,.16,.08,gray);for(const y of [-1,1])p.box(x+.24,y*.045,z+.09,.34,.03,.03,dark)}
  reactor(p,-1.745,0,0,.157)
  const m=p.mesh();glow(m,[-1.98,0,0],0x7fd6ff,1.1,.7,.9)
  return m
}
// The mothership: a long spine, two hangar decks and a tall bridge.
export function carrier(){
  const p=new Parts()
  p.hull([[-2.3,0,0,.3,.2],[-1.7,0,0,.52,.3],[-.2,0,0,.46,.28],[1.2,0,0,.34,.2],[2.4,0,-.04,.07,.06]],[armor,gray,armor,iron])
  for(const y of [-1,1]){
    p.hull([[-1.9,y*.86,-.06,.2,.13],[-1.2,y*.88,-.06,.26,.16],[.6,y*.8,-.06,.22,.13],[1.3,y*.66,-.06,.06,.05]],[gray,armor,gray,iron])
    for(const x of [-1.2,-.3,.5])p.strut([x,y*.4,0],[x,y*.7,-.04],.2,iron,.1)
    // Open hangar mouths, lit from inside.
    for(let i=0;i<4;i++){p.box(-1.1+i*.44,y*1.115,-.05,.3,.02,.13,dark);p.box(-1.1+i*.44,y*1.12,-.1,.26,.02,.02,amber)}
    p.box(-.3,y*.86,.09,1.7,.05,.012,cyan)
    reactor(p,-1.957,y*.86,-.06,.147)
    for(let i=0;i<6;i++)p.box(-1.2+i*.28,y*.891,.128,.182,.292,.036,i===3?yellow:gray)
  }
  p.box(-.9,0,.4,.7,.34,.26,gray);p.box(-.8,0,.62,.42,.26,.2,armor);p.box(-.58,0,.66,.02,.22,.07,cyan);p.box(-1,0,.82,.04,.04,.24,gray)
  for(const x of [.1,.7,1.3]){p.tube(x,0,.27-x*.05,.12,.08,iron,'z');for(const y of [-1,1])p.box(x+.22,y*.045,.33-x*.05,.32,.03,.03,dark)}
  bridge(p,-.835,.759,.315)
  reactor(p,-2.342,0,0,.236)
  const m=p.mesh();glow(m,[-2.6,0,0],0x7fd6ff,1.5,.9,.9);for(const y of [-1,1])glow(m,[-2.15,y*.86,-.06],0x7fd6ff,.7,.5,.8)
  return m
}
// Marks that turn a familiar hull into someone else's.
export function warpaint(hull){
  const p=new Parts(),red=0x1ff3a2c,wide=hull==='flagship'?.9:hull==='cruiser'?.62:.7,long=hull==='flagship'?1.9:1.2
  for(const y of [-1,1]){p.box(-long*.35,y*wide,.12,long,.05,.025,red);p.box(-long*.8,y*wide*.7,.2,.3,.08,.03,red)}
  p.box(long*.5,0,.24,.36,.05,.03,red)
  return p.mesh()
}
