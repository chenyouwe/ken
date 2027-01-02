import {ShaderMaterial} from '@babylonjs/core/Materials/shaderMaterial.js'
import {Texture} from '@babylonjs/core/Materials/Textures/texture.js'
import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture.js'
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture.js'
import {Constants} from '@babylonjs/core/Engines/constants.js'
import {rgb} from './math.js'

export const Add=Constants.ALPHA_ADD,Over=Constants.ALPHA_COMBINE
export const Both=2,Inside=1,Outside=0
export const repeat=Texture.WRAP_ADDRESSMODE,mirror=Texture.MIRROR_ADDRESSMODE

// Textures are declared with the artwork and realized once, on first use.
export class MapSource {
  wrapU=Texture.CLAMP_ADDRESSMODE
  wrapV=Texture.CLAMP_ADDRESSMODE
  constructor(load){this.load=load}
  open(scene){
    if(!this.texture){
      const tex=this.texture=this.load(scene)
      tex.wrapU=this.wrapU;tex.wrapV=this.wrapV
    }
    return this.texture
  }
}
export const canvasMap=canvas=>new MapSource(scene=>{
  const tex=new DynamicTexture('paint',canvas,scene,true,Texture.TRILINEAR_SAMPLINGMODE)
  tex.update(true)
  return tex
})
export const noiseMapFrom=(data,w,h)=>new MapSource(scene=>
  RawTexture.CreateRGBATexture(data,w,h,scene,false,false,Texture.BILINEAR_SAMPLINGMODE))
export const picture=id=>new MapSource(scene=>{
  const image=document.getElementById(id)
  if(!image)return RawTexture.CreateRGBATexture(new Uint8Array([127,127,127,255]),1,1,scene)
  const tex=new Texture(image.src,scene,false,true,Texture.TRILINEAR_SAMPLINGMODE)
  tex.name=id
  return tex
})

const prefix=`
precision highp float;
uniform mat4 world,view,projection,worldView;
uniform vec3 cameraPosition;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
#ifdef INSTANCES
attribute vec4 world0;
attribute vec4 world1;
attribute vec4 world2;
attribute vec4 world3;
#define instanceMatrix mat4(world0,world1,world2,world3)
#endif
`
const fragmentPrefix='precision highp float;\nuniform vec3 cameraPosition;\n'

function upload(effect,key,value){
  if(typeof value==='number')effect.setFloat(key,value)
  else if(value.r!==undefined)effect.setColor3(key,value)
  else if(value.w!==undefined)effect.setVector4(key,value)
  else if(value.z!==undefined)effect.setVector3(key,value)
  else effect.setVector2(key,value)
}

// Programs are shared, per-object animation parameters are bound immediately
// before the draw. No scene, texture or shader is required to author a model.
export class Surface {
  constructor(params){
    Object.assign(this,{uniforms:{},defines:{},side:Outside,opacity:1,depthWrite:true,depthTest:true},params)
  }
  clone(){return new Surface({...this,defines:{...this.defines},uniforms:{...this.uniforms},programs:null})}
  compile(scene,mesh){
    const key=mesh.primitive
    const programs=this.programs??=new Map()
    if(programs.has(key))return programs.get(key)
    const code=this.vertexShader+this.fragmentShader
    const bindings=Object.entries(this.uniforms).filter(([name])=>code.includes(name))
    const params=bindings.filter(([,u])=>!(u.value instanceof MapSource))
    const textures=bindings.filter(([,u])=>u.value instanceof MapSource)
    const options={
      attributes:Object.keys(mesh.shape.attributes),
      uniforms:['world','view','projection','worldView','cameraPosition',...params.map(([k])=>k),...(this.flat?['diffuse','opacity','pixel']:[])],
      samplers:textures.map(([k])=>k),
      defines:Object.entries(this.defines).map(([k,v])=>'#define '+k+' '+v),
      needAlphaBlending:!!this.transparent
    }
    const engine=scene.getEngine()
    const derivatives=engine.webGLVersion===1&&/\b(?:dFdx|dFdy|fwidth)\(/.test(this.fragmentShader)
    const extensions=derivatives?'#extension GL_OES_standard_derivatives : enable\n':''
    const shader=new ShaderMaterial(this.name||'stellar',scene,{
      vertexSource:prefix+this.vertexShader,fragmentSource:extensions+fragmentPrefix+this.fragmentShader
    },options)
    shader.onCompiled=()=>scene.metadata.invalidate()
    shader.backFaceCulling=this.side!==Both
    shader.cullBackFaces=this.side!==Inside
    shader.disableDepthWrite=!this.depthWrite
    if(!this.depthTest)shader.depthFunction=Constants.ALWAYS
    if(this.transparent)shader.alphaMode=this.blending??Over
    if(this.stencilWrite){
      Object.assign(shader.stencil,{enabled:true,func:Constants.NOTEQUAL,funcRef:1,
        opStencilFail:Constants.KEEP,opDepthFail:Constants.KEEP,opStencilDepthPass:Constants.REPLACE})
    }
    shader.zOffset=this.polygonOffsetFactor??0
    shader.zOffsetUnits=this.polygonOffsetUnits??0
    shader.fillMode=this.wireframe?Constants.MATERIAL_WireFrameFillMode:key
    for(const [name,source] of textures)shader.setTexture(name,source.value.open(scene))
    shader.onBindObservable.add(m=>{
      const effect=shader.getEffect()
      if(this.flat){
        effect.setColor3('diffuse',m.surface.color)
        effect.setFloat('opacity',m.surface.opacity)
        effect.setFloat('pixel',m.surface.size*(m.surface.sizeAttenuation===false?1:scene.getEngine().getRenderHeight()*.5))
      }
      for(const [name,ref] of params)upload(effect,name,ref.value)
    })
    programs.set(key,shader)
    return shader
  }
  replaceMap(name,source){
    this.uniforms[name].value=source
    if(this.programs)for(const shader of this.programs.values())shader.setTexture(name,source.open(shader.getScene()))
  }
  dispose(){
    if(!this.programs)return
    for(const shader of this.programs.values())shader.dispose()
    this.programs.clear()
  }
}

const perScene=new WeakMap()
const flatVertex=`
#ifdef PAINTED
attribute vec3 ink;
varying vec3 paint;
#endif
uniform float pixel;
void main(){
#ifdef PAINTED
  paint=ink;
#endif
  vec4 v=worldView*vec4(position,1.);
  gl_Position=projection*v;
#ifdef ATTENUATE
  gl_PointSize=max(1.,pixel/max(.01,-v.z));
#else
  gl_PointSize=pixel;
#endif
}`
const billboard=`
varying vec2 st;
void main(){
  vec4 v=worldView[3];
  v.xy+=position.xy*vec2(length(world[0].xyz),length(world[1].xyz));
  st=uv;
  gl_Position=projection*v;
}`
const flatFragment=`
uniform vec3 diffuse;
uniform float opacity;
#ifdef PAINTED
varying vec3 paint;
#endif
#ifdef HALO
varying vec2 st;
uniform sampler2D mask;
#endif
void main(){
  vec4 outColor=vec4(diffuse,opacity);
#ifdef PAINTED
  outColor.rgb*=paint;
#endif
#ifdef HALO
  outColor.a*=texture2D(mask,st).a;
#endif
  gl_FragColor=outColor;
}`
export class Flat {
  constructor(params={}){
    Object.assign(this,{opacity:1,size:1,side:Outside,depthWrite:true,depthTest:true},params)
    this.color=rgb(params.color??0xffffff)
  }
  compile(scene,mesh){
    if(!perScene.has(scene))perScene.set(scene,new Map())
    const common=perScene.get(scene)
    const key=[this.side,!!this.transparent,this.blending,this.depthWrite,this.depthTest,!!this.vertexColors,
      this.sizeAttenuation!==false,!!this.map,!!this.wireframe,this.polygonOffsetFactor].join('/')
    if(!common.has(key)){
      const defines={},uniforms={}
      if(this.vertexColors)defines.PAINTED=1
      if(this.sizeAttenuation!==false)defines.ATTENUATE=1
      if(this.map){defines.HALO=1;uniforms.mask={value:this.map}}
      const program=new Surface({...this,name:this.map?'halo':'flat',flat:true,defines,uniforms,
        vertexShader:this.map?billboard:flatVertex,fragmentShader:flatFragment})
      common.set(key,program)
    }
    return common.get(key).compile(scene,mesh)
  }
}
