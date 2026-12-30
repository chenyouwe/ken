// Flight sounds, all synthesised. No audio files. The browser only allows
// sound after a tap, so nothing exists until the first flight begins.
// How the engine sounds at a speed: pitch, brightness and loudness, 0 to 1.
export function engine(speed,inside){
  const k=Math.min(1,Math.max(0,speed)/10)
  return {pitch:62+58*k,bright:240+900*k*k+160*k,hum:(.05+.09*k)*(inside?1:.6),wind:(.004+.05*k*k)*(inside?1:.5)}
}
export function createSound({on=true,Context=globalThis.AudioContext??globalThis.webkitAudioContext}={}){
  let ctx=null,flying=false,quiet=true,out,noise,motor=null,hull=null,lastHurt=-1
  const wake=()=>{if(ctx&&on&&flying&&ctx.state!=='running'&&!globalThis.document?.hidden)ctx.resume().catch(()=>{})}
  function start(){
    flying=true
    if(!on||!Context)return
    if(!ctx){
      try{ctx=new Context()}catch{return}
      // The limiter keeps a busy fight from crackling on a phone speaker.
      const limit=ctx.createDynamicsCompressor();limit.threshold.value=-14;limit.ratio.value=8
      out=ctx.createGain();out.gain.value=.7;out.connect(limit);limit.connect(ctx.destination)
      noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
      for(const name of ['pointerup','touchend','keydown'])document.addEventListener(name,wake,true)
      // A page in the background must not keep humming.
      document.addEventListener('visibilitychange',()=>{if(document.hidden)ctx.suspend().catch(()=>{});else wake()})
    }
    wake()
  }
  function hiss(loop){const n=ctx.createBufferSource();n.buffer=noise;n.loop=loop;return n}
  function filter(type,freq,q=.7){const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;return f}
  // One short sound: a source, a level that dies away, and an optional filter.
  function play(source,level,time,through){
    const t=ctx.currentTime,g=ctx.createGain()
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+.004);g.gain.exponentialRampToValueAtTime(.0005,t+time)
    if(through){source.connect(through);through.connect(g)}else source.connect(g)
    g.connect(out);source.start(t,source.buffer?Math.random()*.5:undefined);source.stop(t+time+.02);source.onended=()=>g.disconnect()
  }
  function tone(type,from,to,level,time,through){
    const o=ctx.createOscillator(),t=ctx.currentTime;o.type=type
    o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+time);play(o,level,time,through)
  }
  function rush(from,to,level,time){
    const f=filter('lowpass',from),t=ctx.currentTime
    f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+time);play(hiss(false),level,time,f)
  }
  const sounds={
    lance(){tone('sawtooth',900,90,.2,.34,filter('lowpass',1800));tone('sine',240,60,.2,.3)},
    scatter(){for(let i=0;i<3;i++)tone('square',900+i*170,300,.045,.09,filter('lowpass',2200));rush(2600,500,.07,.09)},
    launch(){rush(500,2600,.2,.5);tone('triangle',160,420,.12,.4)},
    skill(){tone('sine',320,980,.16,.28);tone('triangle',160,490,.1,.34)},
    shot(){const k=.94+Math.random()*.12;tone('sawtooth',1500*k,240*k,.13,.13,filter('lowpass',2600));tone('sine',420*k,120,.16,.09)},
    burst(big){rush(big?2200:1700,90,big?.55:.32,big?1.1:.42);tone('sine',big?130:190,38,big?.5:.28,big?.8:.3)},
    hurt(hard){tone('triangle',210,55,.3+.25*hard,.26);rush(900,140,.25+.25*hard,.2);tone('square',94,70,.07,.16,filter('bandpass',900,2))}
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
    get on(){return on},start,idle,
    // The flight is over. The last sounds ring out, then the device can rest.
    stop(){flying=false;idle();setTimeout(()=>{if(ctx&&!flying)ctx.suspend().catch(()=>{})},1500)},
    set(value){on=value;if(on){if(flying)start()}else if(ctx){idle();ctx.suspend().catch(()=>{})}},
    // An assault: only the loud moments, seen from high above.
    field(news){if(on&&ctx?.state==='running')for(const n of news)if(n.type==='fall')sounds.burst(n.heart);else if(n.type==='strike')sounds.burst(true);else if(n.type==='jam')sounds.skill();else if(n.type==='lost')sounds.shot()},
    // Called every frame of a flight with whatever just happened.
    fly(v,news){
      if(!on||ctx?.state!=='running')return
      const s=v.ship,t=ctx.currentTime,inside=v.view==='cockpit'
      if(!motor)run()
      quiet=false
      const e=engine(v.over?0:Math.hypot(s.vx,s.vy,s.vz),inside),set=(p,x)=>p.setTargetAtTime(x,t,.12)
      set(motor.hum.gain,v.over?0:e.hum);set(motor.wind.gain,v.over?0:e.wind);set(motor.low.frequency,e.bright);set(motor.band.frequency,500+e.bright*.6)
      for(const [o,k] of motor.pair)set(o.frequency,e.pitch*k)
      for(const n of news)if(n.type==='shot')(sounds[n.gun]??sounds.shot)();else if(n.type==='burst')sounds.burst(n.big);else if(n.type==='launch')sounds.launch();else if(n.type==='skill')sounds.skill()
      // Steady damage, such as a black hole, knocks a few times a second.
      const lost=hull===null?0:hull-s.hull
      if(lost>.05&&t-lastHurt>.22){sounds.hurt(Math.min(1,lost/15));lastHurt=t;hull=s.hull}
      else if(lost<=.05)hull=s.hull
      if(v.over&&lost>0)sounds.burst(true)
    }}
}
