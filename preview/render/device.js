import {Engine} from '@babylonjs/core/Engines/engine.js'
import {Scene} from '@babylonjs/core/scene.js'
import {RenderTargetTexture} from '@babylonjs/core/Materials/Textures/renderTargetTexture.js'
import {Color4} from '@babylonjs/core/Maths/math.color.js'
import {V3} from './math.js'
import {Body} from './nodes.js'

export function createDevice(canvas){
  const engine=new Engine(canvas,true,{alpha:true,stencil:true,preserveDrawingBuffer:false,
    audioEngine:false,premultipliedAlpha:true,disableUniformBuffers:true},false)
  const scene=new Scene(engine)
  scene.useRightHandedSystem=true
  scene.detachControl()
  scene.skipPointerMovePicking=true
  scene.autoClear=true
  scene.animationsEnabled=false
  scene.particlesEnabled=false
  scene.collisionsEnabled=false
  scene.fogEnabled=false
  scene.clearColor=new Color4(0,0,0,0)
  const stats={calls:0,triangles:0}
  scene.metadata={stats,invalidate:()=>device.dirty?.()}
  const active={data:[],length:0}
  scene.getActiveMeshCandidates=()=>active
  const order=(a,b)=>a.getMesh().alphaIndex-b.getMesh().alphaIndex
  scene.setRenderingOrder(0,(a,b)=>order(a,b)||a.getMaterial().uniqueId-b.getMaterial().uniqueId,null,
    (a,b)=>order(a,b)||b._distanceToCamera-a._distanceToCamera)
  const gl=canvas.getContext('webgl2')||canvas.getContext('webgl')
  const device={engine,scene,canvas,gl,stats,dirty:null}
  scene.onDataLoadedObservable.add(()=>device.dirty?.())
  engine.onContextRestoredObservable.add(()=>device.dirty?.())
  device.resize=(w,h,ratio)=>{
    engine.setSize(Math.max(1,Math.floor(w*ratio)),Math.max(1,Math.floor(h*ratio)))
    canvas.style.width=w+'px';canvas.style.height=h+'px'
  }
  device.draw=(stage,camera)=>{
    if(engine.isDisposed||gl.isContextLost())return
    engine.beginFrame()
    stats.calls=stats.triangles=0
    scene.activeCamera=camera
    const bg=stage.background
    if(bg)scene.clearColor.set(bg.r,bg.g,bg.b,1)
    else scene.clearColor.set(0,0,0,0)
    camera.getViewMatrix(true)
    stage.collect(active.data)
    active.length=active.data.length
    scene.render(false,true)
    engine.endFrame()
  }

  // Photographs use the actual meshes. One small shared FBO avoids resizing
  // the main drawing buffer while the build menu opens.
  device.ready=async stage=>{
    const subjects=[]
    stage.collect(subjects)
    await Promise.all(subjects.map(m=>m.material.forceCompilationAsync(m,{useInstances:!!m.instanceMatrix})))
  }
  let target
  device.photo=(stage,camera,w,h)=>{
    const previous=scene.activeCamera
    target??=new RenderTargetTexture('catalog',{width:w,height:h},scene,
      {generateMipMaps:false,generateDepthBuffer:true,generateStencilBuffer:true,samples:4})
    const pixels=new Uint8Array(w*h*4)
    camera.outputRenderTarget=target
    try{
      device.draw(stage,camera)
      engine.unBindFramebuffer(target.renderTarget)
      engine._readTexturePixelsSync(target.getInternalTexture(),w,h,-1,0,pixels,true)
    }finally{
      camera.outputRenderTarget=null
      scene.activeCamera=previous
      engine.restoreDefaultFramebuffer()
      camera.dispose()
      stage.dispose()
    }
    return pixels
  }
  return device
}

export function extents(root){
  const min=new V3(Infinity,Infinity,Infinity),max=new V3(-Infinity,-Infinity,-Infinity)
  const v=new V3()
  root.visit(m=>{
    if(!(m instanceof Body)||!m.shape.attributes.tint)return
    const matrix=m.computeWorldMatrix(true),positions=m.shape.attributes.position
    for(let i=0;i<positions.count;i++){
      v.fromBufferAttribute(positions,i).transform(matrix)
      min.minimizeInPlace(v);max.maximizeInPlace(v)
    }
  })
  return {min,max}
}
