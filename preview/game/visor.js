import {beasts,heat,VENT,WELL,CEILING,FIELD,COCKPIT} from './voyage.js'
import {sector} from './sectors.js'
// Aiming marks drawn over the first-person view.
const tone={danger:'#ff7a5c',boss:'#ff4a3a',calm:'#8fc4ff',ore:'#7dff9a',gold:'#f0b35a',power:'#86cfdc',lock:'#ffd27a',line:'#dfe7ee'}
export function createVisor(){
  const layer=document.createElement('canvas'),pen=layer.getContext('2d')
  layer.id='visor';layer.hidden=true;layer.setAttribute('aria-hidden','true')
  document.querySelector('#hud').prepend(layer)
  let hull=100,hurt=0,last=0
  const text=(s,x,y,color,align='center',size=12)=>{pen.font='500 '+size+'px Bahnschrift,"DIN Alternate","PingFang SC","Microsoft YaHei UI",sans-serif';pen.textAlign=align;pen.fillStyle='#05080ccc';pen.fillText(s,x+1,y+1);pen.fillStyle=color;pen.fillText(s,x,y)}
  function corners(x,y,r,color){
    const l=Math.max(5,r*.36);pen.strokeStyle=color;pen.lineWidth=1.6;pen.beginPath()
    for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){pen.moveTo(x+a*r,y+b*(r-l));pen.lineTo(x+a*r,y+b*r);pen.lineTo(x+a*(r-l),y+b*r)}
    pen.stroke()
  }
  return {
    show(on){layer.hidden=!on;hull=100;hurt=0},
    // sight maps a point in space to the screen, or to a direction off it.
    draw(v,sight,now){
      const w=innerWidth,h=innerHeight,dpr=Math.min(2,devicePixelRatio)
      if(layer.width!==Math.round(w*dpr)||layer.height!==Math.round(h*dpr)){layer.width=Math.round(w*dpr);layer.height=Math.round(h*dpr)}
      pen.setTransform(dpr,0,0,dpr,0,0);pen.clearRect(0,0,w,h)
      const dt=Math.min(.1,(now-last)/1000);last=now
      const {ship}=v,mid=sight.center(),area=sector(v.sector),reach=area.sight??Infinity
      if(ship.hull<hull-.4)hurt=1
      hull=ship.hull;hurt=Math.max(0,hurt-dt*2)
      if(hurt||hull<30){ // Damage tints the rim only. The middle stays readable.
        const g=pen.createRadialGradient(mid.x,mid.y,Math.min(w,h)*.42,mid.x,mid.y,Math.max(w,h)*.68)
        g.addColorStop(0,'#ff3a2a00');g.addColorStop(1,'rgba(255,58,42,'+(.34*hurt+(hull<30?.12:0)).toFixed(3)+')');pen.fillStyle=g;pen.fillRect(0,0,w,h)
      }
      const wide=w>h,rx=Math.min(w*.4,h*.42),ry=Math.min(h*.25,rx*1.25),near=[]
      const away=o=>Math.hypot(o.x-ship.x,o.y-ship.y,o.z-ship.z)
      // Things on screen get a mark. The rest get an arrow on the rim.
      const arrow=(p,color,big)=>{
        const a=Math.atan2(p.dy,p.dx),x=mid.x+rx*Math.cos(a),y=mid.y+ry*Math.sin(a),s=big?9:6
        pen.save();pen.translate(x,y);pen.rotate(a);pen.fillStyle=color;pen.beginPath();pen.moveTo(s,0);pen.lineTo(-s*.6,s*.75);pen.lineTo(-s*.25,0);pen.lineTo(-s*.6,-s*.75);pen.fill();pen.restore()
      }
      // Name tags stay clear of the title, the radar and the frame.
      const name=(s,x,y,color)=>text(s,Math.max(70,Math.min(w-70,x)),Math.max(wide?96:215,y),color)
      const inView=p=>p.front&&p.x>14&&p.x<w-14&&p.y>(wide?70:120)&&p.y<h*(wide?.86:.8)
      let ore=null,calm=null,cash=null
      for(const g of v.gems){
        const d=away(g);if(d>Math.min(reach,34))continue
        const p=sight.at(g)
        if(g.kind==='ore'&&(!ore||d<ore.d))ore={p,d};if(g.kind!=='ore'&&(!cash||d<cash.d))cash={p,d}
        if(!inView(p))continue
        const s=Math.max(3,Math.min(9,60/d));pen.strokeStyle=tone[g.kind];pen.globalAlpha=Math.max(.35,1-d/40);pen.lineWidth=1.4
        pen.beginPath();pen.moveTo(p.x,p.y-s*2);pen.lineTo(p.x+s*2,p.y);pen.lineTo(p.x,p.y+s*2);pen.lineTo(p.x-s*2,p.y);pen.closePath();pen.stroke();pen.globalAlpha=1
        if(g.kind==='ore')text(area.ore.name+' '+Math.round(d),p.x,p.y+s*2+15,tone.ore)
      }
      for(const f of v.foes){
        const d=away(f),b=beasts[f.kind];if(d>reach||f.hidden)continue
        const p=sight.at(f),locked=f.id===v.target,seen=inView(p)
        if(b?.calm){
          if(!f.done&&(!calm||d<calm.d))calm={p,d}
          if(seen&&!f.done){
            name(b.name+' '+Math.round(d),p.x,p.y-Math.min(90,p.unit*b.size*.7)-10,tone.calm)
            if(f.seen>0){pen.strokeStyle=tone.calm;pen.lineWidth=3;pen.beginPath();pen.arc(mid.x,mid.y,42,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.min(1,f.seen/4));pen.stroke()}
          }
          continue
        }
        const ace=f.kind==='ace',hot=f.awake||f.kind==='gun'||f.kind==='jelly'&&d<7
        if(seen){
          if(d>30&&!b?.boss&&!ace)continue
          const r=Math.max(9,Math.min(110,p.unit*(b?.size??(ace?1.9:1.3))*.8)),color=locked?tone.lock:b?.boss?tone.boss:tone.danger
          pen.globalAlpha=locked||hot?1:.55;corners(p.x,p.y,r,color)
          if(f.hp<f.max||locked){pen.fillStyle='#0b0f14b0';pen.fillRect(p.x-r,p.y+r+5,r*2,3);pen.fillStyle=color;pen.fillRect(p.x-r,p.y+r+5,r*2*Math.max(0,f.hp/f.max),3);if(ace&&f.guard>0){pen.fillStyle='#8fe9ff';pen.fillRect(p.x-r,p.y+r+10,r*2*f.guard/f.full,2)}}
          if(locked||b?.boss||f.kind==='gun'||ace)name((b?.name??f.title??(f.main?'主炮':'副炮'))+' '+Math.round(d),p.x,p.y-r-7,color)
          pen.globalAlpha=1
        }else if(ace||hot&&d<24)near.push([p,b?.boss?tone.boss:tone.danger,d<9])
      }
      for(const s of v.bolts){const p=sight.at(s);if(!inView(p)&&away(s)<9)near.push([p,tone.lock,false])}
      for(const m of v.missiles)if(m.foe){const p=sight.at(m),d=away(m);if(inView(p)){const s=Math.max(6,60/Math.max(3,d));pen.strokeStyle=tone.boss;pen.lineWidth=2;pen.beginPath();pen.moveTo(p.x-s,p.y-s);pen.lineTo(p.x+s,p.y+s);pen.moveTo(p.x+s,p.y-s);pen.lineTo(p.x-s,p.y+s);pen.stroke()}else near.push([p,tone.boss,d<10])}
      if(v.station&&!v.cleared&&!v.foes.some(f=>f.kind==='gun'&&inView(sight.at(f))))near.push([sight.at(v.station),tone.danger,true])
      if(ore&&!inView(ore.p))arrow(ore.p,tone.ore,false);else if(!ore&&cash&&!inView(cash.p))arrow(cash.p,tone.gold,false)
      if(calm&&!inView(calm.p))arrow(calm.p,tone.calm,false)
      near.forEach(a=>arrow(...a))
      for(const k of v.wells){const d=Math.hypot(k.x-ship.x,k.y-ship.y,ship.z);if(d<reach){const p=sight.at({...k,z:0});if(inView(p))text('黑洞 '+Math.round(d),p.x,p.y-Math.min(120,p.unit*WELL.core)-10,'#c9a4ff')}}
      // Crosshair and gun cone.
      const cone=Math.min(sight.cone(COCKPIT.cone),w*.46)
      pen.strokeStyle=tone.line;pen.globalAlpha=.2;pen.lineWidth=1;pen.beginPath();pen.arc(mid.x,mid.y,cone,0,7);pen.stroke()
      pen.globalAlpha=.9;pen.strokeStyle=v.target?tone.lock:tone.line;pen.lineWidth=1.5;pen.beginPath()
      for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){pen.moveTo(mid.x+a*7,mid.y+b*7);pen.lineTo(mid.x+a*15,mid.y+b*15)}
      pen.stroke();pen.fillStyle=pen.strokeStyle;pen.beginPath();pen.arc(mid.x,mid.y,1.6,0,7);pen.fill()
      // Height above and below the middle of the sector.
      const hx=wide?w*.2:22,hy=mid.y,hs=Math.min(90,h*.12)
      pen.globalAlpha=.55;pen.strokeStyle=tone.line;pen.lineWidth=1;pen.beginPath();pen.moveTo(hx,hy-hs);pen.lineTo(hx,hy+hs)
      for(let i=-2;i<=2;i++){pen.moveTo(hx,hy+i*hs/2);pen.lineTo(hx+(i?5:9),hy+i*hs/2)}
      pen.stroke();pen.globalAlpha=1;const y=hy-ship.lift/CEILING*hs
      pen.fillStyle=tone.power;pen.beginPath();pen.moveTo(hx+4,y);pen.lineTo(hx+12,y-5);pen.lineTo(hx+12,y+5);pen.fill();text('高度',hx-6,hy-hs-8,'#aeb8c0','left',11)
      const out=Math.hypot(ship.x,ship.y)>FIELD-2.5||Math.abs(ship.lift)>CEILING-.6
      const vent=v.vents.some(e=>heat(e,v.time)>VENT.warn&&Math.hypot(e.x-ship.x,e.y-ship.y)<VENT.radius+1)
      const homing=v.missiles.some(m=>m.foe&&m.ship&&away(m)<16)
      if(homing)text('导弹锁定',mid.x,mid.y-62,tone.boss,'center',15);else if(vent)text('热柱即将喷发',mid.x,mid.y-62,tone.boss,'center',15);else if(out)text('星区边界，请转向',mid.x,mid.y-62,tone.lock,'center',14)
    }}
}
