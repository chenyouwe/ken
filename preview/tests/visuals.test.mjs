import test from 'node:test'
import assert from 'node:assert/strict'
import {NullEngine} from '@babylonjs/core/Engines/nullEngine.js'
import {Scene} from '@babylonjs/core/scene.js'
import * as G from '../render/index.js'
import {rockData,rockLevel} from '../game/geology.js'
import {anatomy,hues} from '../game/anatomy.js'
import {beasts} from '../game/sectors.js'
import {nose} from '../game/pilot.js'

test('rock LOD preserves the shape, strata, winding and shared crater rims',()=>{
  for(let variant=0;variant<4;variant++){
    let previous
    for(let level=0;level<=4;level++){
      const rock=rockData(variant,level)
      const {positions,geology,indices}=rock
      const n=positions.length/3
      assert.equal(n,10*4**level+2)
      assert.equal(indices.length,60*4**level)
      assert.equal(geology.length,n*3)
      assert.ok(positions.every(Number.isFinite)&&geology.every(Number.isFinite))
      if(previous){
        assert.deepEqual(positions.slice(0,previous.positions.length),previous.positions)
        for(let i=0;i<previous.geology.length;i+=3){
          assert.equal(geology[i],previous.geology[i])
          assert.equal(geology[i+1],previous.geology[i+1])
        }
      }
      const edges=new Map()
      for(let i=0;i<indices.length;i++){
        const a=indices[i],b=indices[i%3===2?i-2:i+1]
        assert.ok(a>=0&&a<n&&a!==b)
        const key=Math.min(a,b)*n+Math.max(a,b)
        edges.set(key,(edges.get(key)??0)+1)
      }
      assert.ok([...edges.values()].every(v=>v===2))
      const g=new G.Shape().channel('position',positions,3).setIndex(indices).computeVertexNormals()
      const normal=g.attributes.normal.array
      for(let i=0;i<n*3;i+=3){
        const out=normal[i]*positions[i]+normal[i+1]*positions[i+1]+normal[i+2]*positions[i+2]
        assert.ok(out>0,'inward or invalid rock normal')
      }
      previous=rock
    }
  }
})

test('changing flight direction on a LOD boundary does not cause repeated swaps',()=>{
  for(const [ratio,high] of [[.035,2],[.091,3],[.24,4]]){
    assert.equal(rockLevel(ratio,1,false,high),high)
    assert.equal(rockLevel(ratio,1,false,high-1),high-1)
  }
  assert.equal(rockLevel(2,0,true,4),2)
  assert.equal(rockLevel(2,0),4)
  assert.equal(rockLevel(1,300),1)
})

test('all flight species have valid, animated near and far meshes within budget',()=>{
  assert.deepEqual(Object.keys(hues).sort(),Object.keys(beasts).sort())
  for(const kind of Object.keys(beasts)){
    const totals=[]
    for(const near of [false,true]){
      const {body,veil}=anatomy(kind,near)
      assert.ok(body.indices.length)
      const total=(body.indices.length+veil.indices.length)/3
      totals.push(total)
      assert.ok(total<=(near?11000:2200),kind+' triangle budget')
      assert.ok(body.motion.some(x=>x!==0))
      for(const part of [body,veil]){
        const n=part.positions.length/3
        for(const [attribute,size] of [['positions',3],['pigment',4],['motion',4],['uv',2]]){
          assert.equal(part[attribute].length,n*size)
          assert.ok(part[attribute].every(Number.isFinite),kind+' '+attribute)
        }
        assert.ok(part.indices.length%3===0&&part.indices.every(i=>Number.isInteger(i)&&i>=0&&i<n))
        for(let i=0;i<part.join.length;i+=2){
          const a=part.join[i],b=part.join[i+1]
          for(let j=0;j<3;j++)assert.ok(Math.abs(part.positions[a*3+j]-part.positions[b*3+j])<1e-5,kind+' seam')
        }
      }
    }
    assert.ok(totals[0]<totals[1]*.45,kind+' distant geometry')
  }
})

test('the rendered bow follows the flight computer through a bank and a pitch change',()=>{
  const pose=new G.Pose()
  for(const turn of [0,.72,Math.PI/2,-2.63])for(const pitch of [-.96,0,.81]){
    pose.angles(.74,-pitch,turn)
    const bow=new G.V3(1,0,0).transformDirection(pose.compose())
    assert.ok(bow.distanceTo(new G.V3(...nose({turn,pitch})))<1e-6)
  }
})

test('Babylon picking, frustum and projected HUD agree after resizing a right-handed view',t=>{
  const engine=new NullEngine(),scene=new Scene(engine)
  t.after(()=>engine.dispose())
  scene.useRightHandedSystem=true
  scene.metadata={stats:{calls:0,triangles:0},invalidate(){}}
  const stage=new G.Stage(),lens=new G.Lens(58,1,.1,100)
  lens.position.set(1,-7,2);lens.upVector.set(0,0,1);lens.aim(new G.V3())
  const body=new G.Body(G.block(),new G.Flat({color:0x7788ff}))
  const active=[],frustum=new G.Visibility()
  stage.add(body)
  for(const [w,h,x,y] of [[390,844,0,57],[844,390,110,-21],[1290,704,-150,33]]){
    lens.offset(w,h,x,y)
    frustum.setCamera(lens)
    assert.ok(frustum.intersectsSphere(new G.Bounds(new G.V3(),1)))
    assert.ok(!frustum.intersectsSphere(new G.Bounds(new G.V3(2,-14,4),.5)))
    stage.collect(active);scene.render(false,true)
    assert.equal(active.length,1)
    const ndc=new G.V3().ndc(lens)
    assert.ok(Math.abs((ndc.x+1)*w/2-(w/2-x))<1e-3)
    assert.ok(Math.abs((1-ndc.y)*h/2-(h/2-y))<1e-3)
    const ray=lens.ray(w/2-x,h/2-y,w,h)
    const hit=G.hitTest(ray,[stage])
    assert.ok(hit?.pickedMesh===body)
    body.visible=false;stage.collect(active)
    assert.equal(active.length,0);assert.equal(G.hitTest(ray,[stage]),null)
    body.visible=true
  }
  assert.equal(scene.metadata.stats.triangles,36)
  const copy=body.duplicate()
  stage.add(copy);stage.collect(active)
  assert.ok(body.geometry===copy.geometry)
  copy.dispose()
  assert.ok(!body.geometry.isDisposed())
  stage.clear()
  assert.equal(scene.meshes.length,0)
})

test('escorts start on their own side, follow at cruise speed and fire from visible hulls',async()=>{
  const {addMates,stepMates}=await import('../game/aces.js')
  const ship={x:0,y:0,z:0,lift:0,vx:0,vy:0,vz:0,turn:Math.PI/2}
  const v={depth:1,ship,foes:[],events:[]}
  addMates(v,[{hp:10,hull:'cruiser',power:2},{hp:10,hull:'cruiser',power:2}])
  const [right,left]=v.mates
  for(let frame=0;frame<240;frame++){
    if(frame===30)ship.vy=9
    ship.y+=ship.vy/60
    stepMates(v,1/60,()=>assert.fail('no hostiles'))
    assert.ok(right.x>3.9&&left.x< -3.9)
    assert.ok(Math.abs(ship.y-right.y)<1.65)
    assert.ok(Math.abs(left.y-right.y)<1e-10)
  }
  const target={x:right.x,y:right.y+12,z:right.z,hp:20,awake:true}
  v.foes.push(target);right.wait=0
  stepMates(v,1/60,(foe,power)=>{foe.hp-=power})
  assert.equal(target.hp,18)
  assert.deepEqual(v.events[0].from,[right.x,right.y,right.z])
})
