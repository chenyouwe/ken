import {Parts,armor,gray,iron,dark,amber,cyan,white,yellow,glow} from '../machinery.js'
// X is forward. The scout reuses the detailed corvette from craft.js.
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
  p.box(-.75,0,.33,.8,.26,.2,gray);p.box(-.6,0,.49,.34,.2,.16,armor);p.box(-.42,0,.51,.02,.17,.05,cyan)
  for(const y of [-1,1]){
    p.hull([[-1.55,y*.62,-.03,.1,.1],[-.7,y*.6,-.03,.13,.12],[.25,y*.5,-.03,.04,.05]],[gray,iron,gray,iron])
    p.strut([-.9,y*.4,0],[-.9,y*.6,-.02],.14,iron,.08)
    p.tube(-1.6,y*.62,-.03,.075,.12,dark);p.tube(-1.67,y*.62,-.03,.055,.02,white)
    p.box(-.2,y*.37,.02,1.3,.012,.03,amber)
  }
  for(const [x,z] of [[.1,.27],[.62,.21],[-1.2,.31]]){p.tube(x,0,z,.13,.09,iron,'z');p.box(x,0,z+.08,.18,.16,.08,gray);for(const y of [-1,1])p.box(x+.24,y*.045,z+.09,.34,.03,.03,dark)}
  p.tube(-1.78,0,0,.14,.16,dark);p.tube(-1.87,0,0,.11,.02,white)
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
    p.tube(-1.98,y*.86,-.06,.13,.16,dark);p.tube(-2.07,y*.86,-.06,.1,.02,white)
  }
  p.box(-.9,0,.4,.7,.34,.26,gray);p.box(-.8,0,.62,.42,.26,.2,armor);p.box(-.58,0,.66,.02,.22,.07,cyan);p.box(-1,0,.82,.04,.04,.24,gray)
  for(const x of [.1,.7,1.3]){p.tube(x,0,.27-x*.05,.12,.08,iron,'z');for(const y of [-1,1])p.box(x+.22,y*.045,.33-x*.05,.32,.03,.03,dark)}
  p.tube(-2.38,0,0,.2,.16,dark);p.tube(-2.47,0,0,.16,.02,white)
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
