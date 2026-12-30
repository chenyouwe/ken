import {Vector3, Matrix4} from 'three'
import {engineEffects} from '../craft.js'

// A separate title pose shares the game's hull geometry and shader.
export function titleShip(model) {
  const ship = model.clone()
  engineEffects(ship)
  ship.quaternion.setFromRotationMatrix(new Matrix4().lookAt(
    new Vector3(-.84,-1.7,1.1), new Vector3(), new Vector3(0,0,1)
  )).invert()
  ship.visible = false
  // Project a screen-relative position onto the plane in front of the orbit.
  let y = 0
  ship.layout = (camera, width, height) => {
    const wide = width > height
    const depth = 1.96
    const pixel = 2 * (camera.position.z - depth) * Math.tan(camera.fov * Math.PI / 360) / height
    y = -height * (wide ? .22 : .20) * pixel
    ship.position.set(width * (wide ? -.14 : -.075) * pixel, y, depth)
    ship.scale.setScalar(Math.min(width * .20, height * (wide ? .155 : .10)) * pixel)
  }
  const base=ship.rotation.z
  ship.animate = time => { ship.position.y = y * (1 + .095 * Math.sin(time * .9))
    ship.position.x = ship.scale.x * (-.5 + .64*Math.sin(time*.63))
    ship.rotation.z = base + .11*Math.sin(time*.83) }
  return ship
}
