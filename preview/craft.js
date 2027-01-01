import * as T from 'three'
import {mountEngines} from './game/exhaust.js'
import {Parts,polar,line,ring,glow,seeded,tau,iron,dark,armor,ice,gray,blue,yellow,cyan,white,amber,azure} from './machinery.js'

// The tactical view, wingmen and distant ships retain the silhouette and
// light layout but omit panel hardware smaller than a pixel in those views.
export function corvette({compact=false}={}){
 const group=new T.Group(),p=new Parts(.72),random=seeded(44983)
 const shell=[armor,ice,armor,iron,gray,iron,gray,dark]
 const inner=[iron,gray,iron,dark]
 // Split prow, pressure keel, raised cockpit and stepped dorsal armour.
 p.hull([[-.98,0,0,.18,.095],[-.45,0,0,.21,.16],[.1,0,0,.19,.12],[.84,0,0,.092,.061],[1.21,0,0,.04,.019]],inner)
 p.hull([[-.82,0,.11,.14,.076],[-.42,0,.14,.15,.097],[-.02,0,.126,.13,.038],[.39,0,.078,.075,.023]],shell)
 p.hull([[-.35,0,.2,.089,.044],[-.18,0,.19,.083,.084],[.06,0,.153,.061,.049],[.22,0,.134,.026,.009]],[0x117cc8,0x244466,0x16d3ff,dark])
 p.hull([[-.79,0,.18,.052,.02],[-.62,0,.227,.062,.029],[-.32,0,.226,.036,.013]],[blue,ice,blue,iron])
 p.box(-.635,0,.26,.21,.025,.009,cyan)
 p.strut([.26,0,.113],[1.08,0,.045],.013,cyan)
 if(!compact)for(let i=0;i<9;i++)p.box(-.92+i*.016,0,.17,.009,.16,.016,i===2?amber:gray)
 // Ventral shield and service hatch, visible from under the inspection stand.
 p.hull([[-.87,0,-.102,.103,.035],[-.55,0,-.146,.143,.06],[-.12,0,-.137,.152,.052],[.52,0,-.081,.079,.029],[.99,0,-.036,.033,.012]],
  [gray,dark,iron,iron,armor,gray,armor,iron])
 if(!compact){
 p.box(-.46,0,-.204,.439,.185,.02,iron)
 for(let i=0;i<11;i++)p.box(-.657+i*.039,0,-.219,.017,.151,.01,i%5?gray:azure)
 p.box(-.015,0,-.182,.27,.166,.028,gray,0,-.073)
 p.tube(-.02,0,-.2,.078,.014,armor,'z',12)
 p.tube(-.02,0,-.212,.061,.013,dark,'z',12)
 p.tube(-.02,0,-.222,.044,.011,azure,'z',12)
 p.tube(-.02,0,-.229,.034,.008,iron,'z',12)
 p.box(-.02,0,-.237,.052,.008,.007,white)
 }
 for(let k of [-1,1]){
   function body(rows,colors=shell){p.hull(rows.map(([x,y,...rest])=>[x,k*y,...rest]),colors)}
   const A=(x,y,z,w,d,h,c,a=0,b=0)=>p.box(x,k*y,z,w,d,h,c,k*a,b)
   const B=(a,b,r,c,d)=>p.strut([a[0],k*a[1],a[2]],[b[0],k*b[1],b[2]],r,c,d)
   // Blade armour split by a lit central channel
   body([[.12,.124,.04,.08,.065],[.44,.116,.017,.093,.081],[.92,.069,.018,.05,.04],[1.32,.034,.016,.02,.015]])
   B([.23,.113,.109],[1.18,.04,.042],.027,blue,.007)
   B([.18,.204,.024],[.92,.117,.02],.023,iron,.036)
   B([.5,.183,.036],[.9,.132,.03],.011,cyan)
   if(!compact)for(let i=0;i<5;i++)A(.43+i*.021,.203-i*.002,.035,.009,.004,.026,white,-.11)
   // Nested wing plates with a swept negative space and outboard skids.
   body([[-1.12,.64,.01,.035,.024],[-.96,.54,.0,.13,.035],[-.62,.38,0,.245,.049],[-.16,.29,.0,.17,.083],[.27,.17,.012,.062,.04]],inner)
   body([[-1.09,.65,.032,.026,.014],[-.87,.55,.046,.108,.021],[-.3,.32,.075,.136,.028],[.08,.212,.085,.057,.017]])
   B([-.89,.61,.07],[-.02,.223,.108],.049,blue,.009)
   B([-.75,.61,.064],[-.26,.411,.095],.013,cyan,.008)
   B([-1.08,.64,.064],[-.3,.31,.106],.01,ice)
   body([[-1.15,.58,.035,.031,.043],[-.91,.56,.046,.049,.057],[-.56,.5,.067,.023,.032],[-.29,.454,.059,.008,.006]])
   B([-1.06,.582,.103],[-.69,.526,.105],.027,blue)
   if(!compact)for(let j=0;j<4;j++) A(-.98+.048*j,.504-.022*j,.065,.017,.069,.008,j===1?yellow:iron,-.35)
   // Exposed conduits and thrust pods.
   if(!compact)for(let j=0;j<5;j++)p.tube(-.61,k*(.14+j*.023),.108,.017,.69,j===1?cyan:gray)
   body([[-1.09,.309,.055,.11,.106],[-.68,.305,.07,.14,.149],[-.21,.291,.045,.129,.12],[.31,.208,.011,.04,.067]],inner)
   body([[-.89,.306,.17,.125,.055],[-.64,.308,.188,.119,.062],[-.44,.304,.186,.108,.051],[-.31,.298,.174,.097,.027]])
   body([[-.286,.298,.14,.098,.055],[-.03,.27,.118,.093,.06],[.28,.228,.09,.08,.054],[.58,.18,.053,.03,.018]])
   B([-.27,.31,.196],[.3,.23,.145],.036,blue,.008)
   B([-.81,.397,.131],[-.28,.392,.105],.009,cyan)
   B([-.9,.306,.235],[-.35,.302,.207],.054,blue,.01)
   // Swept dorsal stabilisers
   body([[-1.1,.35,.363,.009,.01],[-.94,.345,.31,.014,.089],[-.74,.334,.244,.015,.071],[-.57,.324,.228,.011,.016]],[blue,ice,blue,gray])
   B([-.965,.365,.361],[-.708,.349,.259],.012,white)
   if(!compact)for(let j=0;j<10;j++)A(-.856+j*.03,.244,.249,.014,.056,.009,j===1?amber:iron)
   if(!compact)for(let j=0;j<7;j++)A(-.77+j*.049,.435,.09,.017,.009,.09,gray,0,.3)
   for(let [x,y,z,r] of [[-1.063,.31,.053,.108],[-1.13,.58,.037,.043],[-.989,.09,-.012,.065]]){
     if(compact){
       p.tube(x-.035,k*y,z,r*1.18,.166,iron,'x',9)
       p.tube(x-.126,k*y,z,r,.021,cyan,'x',9)
       p.tube(x-.142,k*y,z,r*.68,.014,white,'x',9)
       continue
     }
     for(let [dx,f,len,col] of [[.02,1.24,.13,gray],[-.042,1.18,.036,dark],[-.066,1.15,.013,cyan],[-.088,1.16,.034,iron],[-.109,.98,.022,azure],[-.129,.76,.024,white]]){
       p.tube(x+dx,k*y,z,r*f,len,col,'x',16)
     }
     for(let j=0;j<12;j++){
       const a=tau*j/12
       A(x-.072,y+r*1.13*Math.cos(a),z+r*1.13*Math.sin(a),.09,r*.22,r*.22,j%2?gray:armor)
     }
   }
   if(!compact)for(let j=0;j<65;j++){
     const x=random()*.9-.91
     A(x,.4+random()*.045,.03+random()*.047,random()*.054+.013,.015,.008,j%11===0?amber:j%2?iron:gray)
   }
   // Keel rails, recessed thrust ducts, wing strakes and running lights.
   body([[-1.055,.306,-.041,.075,.025],[-.77,.311,-.076,.108,.043],[-.47,.306,-.068,.118,.054],[-.17,.282,-.047,.091,.029],[.23,.213,-.051,.052,.023]],
        [gray,iron,gray,gray,armor,ice,armor,iron])
   if(!compact){
   A(-.663,.306,-.118,.391,.112,.013,iron)
   for(let i=0;i<8;i++)A(-.824+i*.045,.306,-.128,.021,.083,.008,i===1?cyan:gray)
   for(let i=0;i<3;i++)p.tube(-.61,k*(.156+i*.024),-.121,.012,.566,i===1?blue:gray)
   B([-.797,.423,-.05],[-.249,.345,-.075],.018,blue)
   B([-.967,.55,-.05],[-.467,.401,-.069],.023,armor)
   B([-.965,.534,-.055],[-.663,.441,-.07],.01,cyan)
   B([-.405,.24,-.128],[.146,.183,-.071],.023,blue)
   B([-.25,.118,-.192],[.427,.069,-.119],.025,armor)
   B([-.77,.114,-.177],[-.333,.12,-.207],.011,cyan)
   B([.245,.038,-.145],[.815,.022,-.066],.012,blue)
   A(-.316,.324,-.104,.094,.064,.015,yellow,0,-.12)
   A(-.36,.424,.029,.125,.017,.017,cyan,-.26)
   for(let i=0;i<6;i++)A(-.689+i*.05,.443-i*.011,.035,.02,.016,.058,i===5?amber:armor,-.24)
   }
   // Twin sensor lances
   if(compact)A(.425,.274,.002,.758,.032,.032,gray)
   else{
     p.tube(.4,k*.274,.002,.018,.69,gray)
     p.tube(.71,k*.274,.002,.013,.16,dark)
     p.tube(.793,k*.274,.002,.014,.021,amber)
   }
   A(.09,.309,.007,.21,.01,.029,blue)
   A(.065,.32,.013,.06,.009,.013,white)
 }
 p.positions=p.positions.map((value,i)=>i%3===1?value*1.22:value)
 group.add(p.mesh())
 return group
}

// The title, model viewer and hangar use the same six nozzles as flight.
export function engineEffects(ship){
 const engines=mountEngines(ship)
 engines.thrust.value=.31
 return (time,power)=>{
   engines.clock.value=time
   engines.thrust.value=power
 }
}

export function displayShip(model){
 const carrier=new T.Group(),dial=new T.Group(),ship=model.clone()
 carrier.add(ship,dial)
 engineEffects(ship)
 dial.position.z=-.45
 const ticks=new Parts()
 for(let [r,col,a] of [[.48,0x3f7fff,.47],[.59,0x5297ff,.42],[.84,0x517bff,.3],[1.03,0x77dfff,.78],[1.08,0x41afff,.62],[1.27,0x187eff,.72],[1.31,0x87cfff,.48]])ring(dial,r,0,col,a)
 for(let j=0;j<180;j++){
    const a=j/180*tau
    ticks.strut(polar(1.1,a),polar(j%5?1.135:1.213,a),.006,j%15?azure:cyan)
    if(j%15===0){
      ticks.arc(1.255,.026,.002,.003,a,a+.215,j%30?azure:cyan)
      ticks.arc(.994,.016,.002,.002,a+.078,a+.293,azure)
      ticks.arc(.634,.038,.002,.002,a+.018,a+.264,azure)
      line(dial,[polar(.45,a),polar(.99,a)],0x4bbdff,.28)
    }
 }
 dial.add(ticks.mesh())
 const beam=new T.Mesh(new T.CylinderGeometry(1.18,.95,.6,100,1,true).rotateX(Math.PI/2),
 new T.ShaderMaterial({side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
 vertexShader:'varying vec2 tex;void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec2 tex;void main(){float t=fract(tex.x*270.);
 gl_FragColor=vec4(.018,.44,1.,(.38*step(.89,t)+.18)*pow(1.-tex.y,3.));}`}))
 beam.position.z=-.15;carrier.add(beam)
 glow(carrier,[0,0,-.45],0x043fff,3.2,1.54,.74)
 // Scan sweeps in model space, so the highlight stays attached as the hull moves.
 const ghost=new T.LineSegments(new T.WireframeGeometry(ship.children[0].geometry),new T.ShaderMaterial({
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,
   uniforms:{slice:{value:.24}},
   vertexShader:`varying vec3 p;void main(){
     p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
   }`,
   fragmentShader:`varying vec3 p;uniform float slice;void main(){
     float d=abs(p.x-slice);
     float band=1.-smoothstep(.018,.16,d);
     vec3 tint=mix(vec3(.044,.285,1.),vec3(.19,1.,.99),smoothstep(-.08,.18,p.z));
     gl_FragColor=vec4(mix(tint,vec3(.72,1.,1.),band),.26+band*.53);
   }`
 }))
 ghost.visible=false;ship.add(ghost)
 return {carrier,dial,ship,ghost}
}
