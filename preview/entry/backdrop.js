import * as G from '../render/index.js'
import {engineEffects} from '../craft.js'

// A separate title pose shares the game's hull geometry and shader.
export function titleShip(model) {
  const ship = model.duplicate()
  const thrust=engineEffects(ship)
  G.sightRotation(ship.orientation,
    new G.V3(-.84,-1.7,1.1), new G.V3(), new G.V3(0,0,1)
  ).conjugateInPlace()
  ship.visible = false
  // Project a screen-relative position onto the plane in front of the orbit.
  let x = 0, y = 0
  ship.layout = (camera, width, height) => {
    const wide = width > height
    const depth = 1.96
    const pixel = 2 * (camera.position.z - depth) * Math.tan(camera.degrees * Math.PI / 360) / height
    y = -height * (wide ? .22 : .175) * pixel
    x = width * (wide ? -.11 : -.075) * pixel
    ship.position.set(x, y, depth)
    ship.scaling.setAll(Math.min(width * .20, height * (wide ? .155 : .10)) * pixel)
  }
  const attitude=ship.orientation.clone()
  ship.animate = time => {
    // Slow tracking pass. The ship leans into the arc, with a slight
    // lag between the throttle change and lateral motion.
    const a = time * .34
    ship.position.x = x + ship.scaling.x * .40 * Math.sin(a)
    ship.position.y = y + ship.scaling.x * .13 * Math.sin(a + .5)
    ship.orientation.copyFrom(attitude)
    ship.rotateX(-.1 * Math.sin(a))
    ship.rotateZ(.075 * Math.cos(a))
    thrust(time, .53 + .13 * Math.cos(a + .6))
  }
  return ship
}
