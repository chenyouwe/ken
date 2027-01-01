import {Vector3, Matrix4} from 'three'
import {engineEffects} from '../craft.js'

// A separate title pose shares the game's hull geometry and shader.
export function titleShip(model) {
  const ship = model.clone()
  const thrust=engineEffects(ship)
  ship.quaternion.setFromRotationMatrix(new Matrix4().lookAt(
    new Vector3(-.84,-1.7,1.1), new Vector3(), new Vector3(0,0,1)
  )).invert()
  ship.visible = false
  // Project a screen-relative position onto the plane in front of the orbit.
  let x = 0, y = 0
  ship.layout = (camera, width, height) => {
    const wide = width > height
    const depth = 1.96
    const pixel = 2 * (camera.position.z - depth) * Math.tan(camera.fov * Math.PI / 360) / height
    y = -height * (wide ? .22 : .175) * pixel
    x = width * (wide ? -.11 : -.075) * pixel
    ship.position.set(x, y, depth)
    ship.scale.setScalar(Math.min(width * .20, height * (wide ? .155 : .10)) * pixel)
  }
  const attitude=ship.rotation.clone()
  ship.animate = time => {
    // Slow tracking pass. The ship leans into the arc, with a slight
    // lag between the throttle change and lateral motion.
    const a = time * .34
    ship.position.x = x + ship.scale.x * .40 * Math.sin(a)
    ship.position.y = y + ship.scale.x * .13 * Math.sin(a + .5)
    ship.rotation.copy(attitude)
    ship.rotateX(-.1 * Math.sin(a))
    ship.rotateZ(.075 * Math.cos(a))
    thrust(time, .53 + .13 * Math.cos(a + .6))
  }
  return ship
}
