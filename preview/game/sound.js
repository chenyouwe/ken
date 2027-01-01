// All sounds are synthesised. No audio files. The browser only allows sound
// after a tap, so nothing exists until the first tap or flight.
// How the engine sounds at a speed: pitch, brightness and loudness, 0 to 1.
export function engine(speed,inside){
  const k=Math.min(1,Math.max(0,speed)/10)
  return {pitch:62+58*k,bright:240+900*k*k+160*k,hum:(.05+.09*k)*(inside?1:.6),wind:(.004+.05*k*k)*(inside?1:.5)}
}
export function createSound({on=true,Context=globalThis.AudioContext??globalThis.webkitAudioContext}={}){
  let ctx=null,flying=false,quiet=true,out,noise,motor=null,hull=null,lastHurt=-1,said=0,gesture=-1e9,resting=0
  const wake=()=>{if(ctx&&on&&flying&&ctx.state!=='running'&&!globalThis.document?.hidden)ctx.resume().catch(()=>{})}
  function open(){
    if(!on||!Context)return false
    if(!ctx){
      try{ctx=new Context()}catch{return false}
      // The limiter keeps a busy fight from crackling on a phone speaker.
      const limit=ctx.createDynamicsCompressor();limit.threshold.value=-14;limit.ratio.value=8
      out=ctx.createGain();out.gain.value=.7;out.connect(limit);limit.connect(ctx.destination)
      noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
      for(const name of ['pointerup','touchend','keydown'])document.addEventListener(name,wake,true)
      // A page in the background must not keep humming.
      document.addEventListener('visibilitychange',()=>{if(document.hidden)ctx.suspend().catch(()=>{});else wake()})
    }
    return true
  }
  function start(){flying=true;if(open())wake()}
  // Silence for a while lets the device sleep. Any tap wakes it again.
  function rest(ms=1500){clearTimeout(resting);resting=setTimeout(()=>{if(ctx&&!flying)ctx.suspend().catch(()=>{})},ms);resting?.unref?.()}
  function hiss(loop){const n=ctx.createBufferSource();n.buffer=noise;n.loop=loop;return n}
  function filter(type,freq,q=.7){const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;return f}
  // One short sound: a source, a level that dies away, and an optional filter.
  function play(source,level,time,through,wait=0){
    const t=ctx.currentTime+wait,g=ctx.createGain()
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.004);g.gain.exponentialRampToValueAtTime(.0005,t+time)
    if(through){source.connect(through);through.connect(g)}else source.connect(g)
    g.connect(out);source.start(t,source.buffer?Math.random()*.5:undefined);source.stop(t+time+.02);source.onended=()=>g.disconnect()
  }
  function tone(type,from,to,level,time,through,wait=0){
    const o=ctx.createOscillator(),t=ctx.currentTime+wait;o.type=type
    o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+time);play(o,level,time,through,wait)
  }
  function rush(from,to,level,time,wait=0){
    const f=filter('lowpass',from),t=ctx.currentTime+wait
    f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+time);play(hiss(false),level,time,f,wait)
  }
  const sounds={
    lance(){tone('sawtooth',900,90,.2,.34,filter('lowpass',1800));tone('sine',240,60,.2,.3)},
    scatter(){for(let i=0;i<3;i++)tone('square',900+i*170,300,.045,.09,filter('lowpass',2200));rush(2600,500,.07,.09)},
    launch(){rush(500,2600,.2,.5);tone('triangle',160,420,.12,.4)},
    skill(){tone('sine',320,980,.16,.28);tone('triangle',160,490,.1,.34)},
    shot(){const k=.94+Math.random()*.12;tone('sawtooth',1500*k,240*k,.13,.13,filter('lowpass',2600));tone('sine',420*k,120,.16,.09)},
    burst(big){rush(big?2200:1700,90,big?.55:.32,big?1.1:.42);tone('sine',big?130:190,38,big?.5:.28,big?.8:.3)},
    brake(){rush(1050,165,.13,.28);tone('triangle',184,63,.12,.25)},
    alarm(){tone('sine',450,430,.09,.12);tone('sine',610,590,.1,.16,undefined,.15)},
    hurt(hard){tone('triangle',210,55,.3+.25*hard,.26);rush(900,140,.25+.25*hard,.2);tone('square',94,70,.07,.16,filter('bandpass',900,2))}
  }
  // Notes of a bell, one after another.
  const bells=(notes,gap,level,time)=>notes.forEach((n,i)=>{tone('sine',n,n*.998,level,time,undefined,i*gap);tone('triangle',n*2,n*2,level*.22,time*.45,undefined,i*gap)})
  const clank=(wait,level=.09)=>{const k=.92+Math.random()*.16;tone('square',620*k,410*k,level*.5,.06,filter('bandpass',1500,3),wait);rush(4200,900,level,.07,wait)}
  const thud=(wait=0,level=.4)=>{tone('sine',150,42,level,.26,undefined,wait);rush(1100,120,level*.6,.2,wait)}
  // Everything outside a flight. n makes a chain of landmarks climb in pitch.
  const touches={
    tap(){tone('sine',1250,820,.1,.05);rush(5200,2400,.03,.025)},
    back(){tone('sine',760,480,.1,.07)},
    pick(){tone('sine',660,680,.09,.07);tone('sine',990,1000,.08,.1,undefined,.055)},
    deny(){tone('triangle',210,170,.16,.1);tone('triangle',170,130,.16,.16,undefined,.11)},
    // Set down, bolted on, and the crane swings away.
    place(){thud();clank(.13);clank(.24,.07);clank(.33,.06);tone('sawtooth',170,330,.05,.4,filter('lowpass',900),.1)},
    upgrade(){thud(0,.25);tone('sawtooth',150,560,.09,.55,filter('lowpass',1300));clank(.2);clank(.34);clank(.46,.07)},
    move(){rush(500,2200,.12,.24);thud(.2,.3)},
    remove(){rush(1900,110,.36,.75);tone('sine',120,36,.3,.5);for(const w of [.09,.2,.36])clank(w,.07)},
    done(){bells([523,784,1047],.085,.13,.5)},
    coin(){bells([1319,1976],.07,.09,.32)},
    note(){bells([784,988],.1,.1,.35)},
    gather(){rush(300,3200,.14,.55);tone('sine',180,620,.09,.55)},
    fuse(n=0,big=false){
      const k=2**(Math.min(4,n)*2/12);thud(0,big?.6:.45)
      bells((big?[392,523,659,784,1047,1319]:[523,659,784,1047]).map(f=>f*k),big?.1:.07,.14,big?1.5:.8);rush(6000,1500,.05,.6,.05)
    },
    tier(){thud(0,.4);bells([392,523,659,784],.13,.14,.6);for(const f of [523,659,784,1047])tone('triangle',f,f,.08,1.5,undefined,.56)}
  }
  function touch(name,...how){
    said=performance.now()
    if(!open())return
    // Without a recent tap the browser may refuse to wake. A sound that comes
    // late is worse than none, so it is dropped then.
    if(ctx.state!=='running'){if(globalThis.document?.hidden)return;ctx.resume().catch(()=>{});if(performance.now()-gesture>1000)return}
    touches[name](...how);if(!flying)rest(15000)
  }
  // Every button clicks, unless its order already made a sound of its own.
  function listen(){
    for(const name of ['pointerup','touchend','keydown'])document.addEventListener(name,()=>{gesture=performance.now()},true)
    document.addEventListener('click',e=>{
      const b=e.target.closest?.('button,[role=button],a[href]');if(!b||b.closest('#skills'))return
      const at=gesture=performance.now(),back=/^[‹×✕]|返回|取消|关闭$|^继续建城/.test((b.getAttribute('aria-label')||b.textContent).trim())
      if(open()&&ctx.state!=='running')ctx.resume().catch(()=>{})
      setTimeout(()=>{if(said<at)touch(back?'back':'tap')})
    },true)
  }
  function run(){
    const hum=ctx.createGain(),wind=ctx.createGain(),low=filter('lowpass',240),band=filter('bandpass',700,.5),air=hiss(true)
    hum.gain.value=wind.gain.value=0
    const pair=[1,1.012].map(k=>{const o=ctx.createOscillator();o.type='sawtooth';o.connect(low);o.start();return [o,k]})
    low.connect(hum);hum.connect(out);air.connect(band);band.connect(wind);wind.connect(out);air.start()
    motor={hum,wind,low,band,pair}
  }
  function idle(){hull=null;if(motor&&!quiet){quiet=true;const t=ctx.currentTime;motor.hum.gain.setTargetAtTime(0,t,.08);motor.wind.gain.setTargetAtTime(0,t,.08)}}
  return {
    get on(){return on},start,idle,touch,listen,
    // The flight is over. The last sounds ring out, then the device can rest.
    stop(){flying=false;idle();rest()},
    set(value){on=value;if(on){if(flying)start()}else if(ctx){idle();ctx.suspend().catch(()=>{})}},
    // An assault: only the loud moments, seen from high above.
    field(news){if(on&&ctx?.state==='running')for(const n of news)if(n.type==='fall')sounds.burst(n.heart);else if(n.type==='strike')sounds.burst(true);else if(n.type==='jam')sounds.skill();else if(n.type==='lost')sounds.shot()},
    // Called every frame of a flight with whatever just happened.
    fly(v,news){
      if(!on||ctx?.state!=='running')return
      const s=v.ship,t=ctx.currentTime,inside=v.view==='cockpit'
      if(!motor)run()
      quiet=false
      const speed=Math.hypot(s.vx,s.vy,s.vz),thrust=Math.abs(s.throttle??0)*10
      const e=engine(v.over?0:speed*.68+thrust*.32,inside),set=(p,x)=>p.setTargetAtTime(x,t,.12)
      set(motor.hum.gain,v.over?0:e.hum);set(motor.wind.gain,v.over?0:e.wind);set(motor.low.frequency,e.bright);set(motor.band.frequency,500+e.bright*.6)
      for(const [o,k] of motor.pair)set(o.frequency,e.pitch*k)
      let fired=false
      for(const n of news){
        if(n.type==='shot'&&!fired){(sounds[n.gun]??sounds.shot)();fired=true}
        if(n.type==='burst')sounds.burst(n.big)
        if(n.type==='launch')sounds.launch()
        if(n.type==='skill'||n.type==='order')sounds.skill()
        if(n.type==='warning')sounds.alarm()
        if(n.type==='brake')sounds.brake()
        if(n.type==='evade')sounds.skill()
        if(n.type==='break')rush(3800,230,.17,.42)
      }
      // Steady damage, such as a black hole, knocks a few times a second.
      const lost=hull===null?0:hull-s.hull
      if(lost>.05&&t-lastHurt>.22){sounds.hurt(Math.min(1,lost/15));lastHurt=t;hull=s.hull}
      else if(lost<=.05)hull=s.hull
      if(v.over&&lost>0)sounds.burst(true)
    }}
}
