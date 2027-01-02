import {V3} from '../render/math.js'

// Star, scattered skylight and planet bounce in the game's Z-up coordinates.
// Share these between all physical surfaces. The hangar uses a softbox.
export const sectors={
  studio:{dir:[-.48,.63,.74],key:[1.18,1.10,.98],fill:[.34,.53,.83],bounce:[.23,.52,.84]},
  belt:  {dir:[.185,1,.154],key:[1.46,1.21,.92],fill:[.36,.56,.83],bounce:[.18,.58,.93]},
  frost: {dir:[.216,1,.145],key:[1.06,1.36,1.58],fill:[.25,.57,.94],bounce:[.29,.9,1.]},
  ember: {dir:[-.22,1,.17],key:[1.75,.88,.39],fill:[.65,.36,.42],bounce:[1.,.24,.055]},
  void:  {dir:[.46,.92,.32],key:[1.41,1.,1.66],fill:[.41,.29,.68],bounce:[.73,.28,1.]}
}
export const lighting={
  keyDir:{value:new V3()},keyLight:{value:new V3()},skyLight:{value:new V3()},bounce:{value:new V3()}
}
let current
export function illuminate(id='studio'){
  if(id===current)return
  current=id
  const {dir,key,fill,bounce}=sectors[id]
  lighting.keyDir.value.set(...dir).normalize()
  lighting.keyLight.value.set(...key)
  lighting.skyLight.value.set(...fill)
  lighting.bounce.value.set(...bounce)
}
illuminate()
export const lightGLSL='uniform vec3 keyDir,keyLight,skyLight,bounce;\n'
