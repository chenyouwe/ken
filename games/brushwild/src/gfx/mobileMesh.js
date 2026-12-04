const BRICK = [.69, .40, .33];
const PAPER = [.90, .79, .61];
const WOOD = [.50, .36, .23];
const WATER = [.54, .70, .75];

const cube = [
  [-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1],
  [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1],
];
const boxFaces = [
  [0, 4, 5, 1, .84], [1, 5, 6, 2, .92], [2, 6, 7, 3, 1], [3, 7, 4, 0, .80], [4, 7, 6, 5, 1.06],
];
const peak = [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [0, 1, 0]];
const peakFaces = [[0, 4, 1, .82], [1, 4, 2, .92], [2, 4, 3, 1], [3, 4, 0, .90]];
const roof = [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [0, 1, -1], [0, 1, 1]];
const roofFaces = [[0, 4, 5, 3, .86], [4, 1, 2, 5, 1], [0, 1, 4, .91], [2, 3, 5, .93]];
const jewel = [[-1, .44, 0], [0, .44, -1], [1, .44, 0], [0, .44, 1], [0, 1, 0], [0, 0, 0]];
const jewelFaces = [
  [0, 4, 1, .83], [1, 4, 2, .94], [2, 4, 3, 1], [3, 4, 0, .90],
  [0, 1, 5, .72], [1, 2, 5, .80], [2, 3, 5, .84], [3, 0, 5, .76],
];

function vertex(out, p, color, shade = 1) {
  out.push(p[0], p[1], p[2], color[0] * shade, color[1] * shade, color[2] * shade);
}

function mesh(out, points, faces, x, y, z, rx, height, rz, yaw, color) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const moved = points.map(p => [x + p[0] * rx * c - p[2] * rz * s,
    y + p[1] * height, z + p[0] * rx * s + p[2] * rz * c]);
  for (const face of faces) {
    const shade = face[face.length - 1];
    for (let i = 1; i < face.length - 2; i += 1) {
      vertex(out, moved[face[0]], color, shade);
      vertex(out, moved[face[i]], color, shade);
      vertex(out, moved[face[i + 1]], color, shade);
    }
  }
}

function box(out, x, y, z, rx, h, rz, yaw, color) {
  mesh(out, cube, boxFaces, x, y, z, rx, h, rz, yaw, color);
}

export function rectangle(out, x, y, z, w, h, color) {
  const a = [x, y, z], b = [x+w, y, z], c = [x, y+h, z], d = [x+w, y+h, z];
  for (const p of [a,b,c,b,d,c]) vertex(out, p, color);
}

export function disc(out, x, y, z, size, color, screen = false, aspect = 1) {
  const center = [x,y,z];
  const point = angle => screen
    ? [x + Math.cos(angle) * size / aspect, y + Math.sin(angle) * size, z]
    : [x + Math.cos(angle) * size, y, z + Math.sin(angle) * size];
  const n = 12;
  for (let i = 0; i < n; i += 1) {
    vertex(out, center, color);
    vertex(out, point(i * Math.PI * 2 / n), color);
    vertex(out, point((i + 1) * Math.PI * 2 / n), color);
  }
}

export function ground(out, points, color, wet) {
  const a = points[0], b = points[1], c = points[2], d = points[3];
  const shade = wet ? 1 : Math.max(.77, Math.min(1.11, 1 + (a[1] - b[1] + a[1] - c[1]) * .06));
  for (const p of [a,c,b,b,c,d]) vertex(out, p, wet ? WATER : color, shade);
}

export function propModel(out, prop) {
  const { x, y, z, scale: s, rot, def } = prop;
  const r = def.reach * s, h = def.height * s, color = def.map;
  switch (def.id) {
    case 'house': {
      const roofColor = prop.seed < .34 ? [.57, .43, .31] : prop.seed < .67 ? BRICK : [.40, .51, .53];
      box(out, x, y, z, r * .65, h * .57, r * .47, -rot, PAPER);
      mesh(out, roof, roofFaces, x, y + h * .57, z, r * .75, h * .43, r * .54, -rot, roofColor);
      const door = r * .48;
      box(out, x - Math.sin(rot) * door, y, z + Math.cos(rot) * door, r * .15, h * .38, r * .035, -rot, WOOD);
      return;
    }
    case 'tree': case 'pine': case 'birch': case 'palm': case 'willow': case 'deadtree':
      box(out, x, y, z, r * .16, h * .56, r * .16, 0, WOOD);
      mesh(out, def.id === 'pine' ? peak : jewel, def.id === 'pine' ? peakFaces : jewelFaces, x, y + h * .35,
        z, r * .9, h * .72, r * .86, -rot, [color[0]+.17, color[1]+.10, color[2]+.10]);
      return;
    case 'tent': case 'stall':
      box(out, x, y, z, r * .60, h * .5, r * .60, -rot, WOOD);
      mesh(out, roof, roofFaces, x, y+h*.38, z, r*.8, h*.62, r*.7, -rot, PAPER);
      return;
    case 'signpost': case 'lamp':
      box(out, x, y, z, r * .14, h * .88, r * .14, -rot, WOOD);
      box(out, x, y+h*.65, z, r*.75, h*.29, r*.18, -rot, color);
      return;
    case 'waystone': case 'pillar': case 'beacon':
      box(out, x, y, z, r * .50, h * .83, r * .50, -rot, color);
      mesh(out, peak, peakFaces, x, y+h*.83, z, r*.55, h*.17, r*.55, -rot, color);
      return;
    default:
      mesh(out, jewel, jewelFaces, x, y, z, r * .78, h, r * .73, -rot, color);
  }
}

export function actorModel(out, actor) {
  const { x, y, z, yaw, kind, radius, height, scale, grow, colors, lift } = actor;
  const r = radius * scale * grow;
  if (r < .01 || actor.gone) return;
  const base = y + lift;
  const h = height * scale * grow, facing = -yaw;
  if (actor.ride) {
    const type = actor.ride;
    if (type === 'worm') {
      for (let segment = 0; segment < 5; segment += 1) {
        mesh(out, jewel, jewelFaces, x + Math.sin(yaw) * segment * .58, base, z - Math.cos(yaw) * segment * .58,
          .58 - .045 * segment, .65, .57, facing, [.75,.49,.25]);
      }
    } else if (type === 'flight' || type === 'courier') {
      box(out, x, base+.13, z, 1.75, .1, .35, facing, [.75,.70,.51]);
      box(out, x, base+.1, z, .32, .34, 1.16, facing, type === 'courier' ? BRICK : [.72,.79,.75]);
    } else {
      box(out, x, base, z, .62, .48, .96, facing, type === 'race' ? [.29,.39,.55] : BRICK);
      box(out, x, base+.48, z, .47, .24, .4, facing, [.63,.75,.74]);
    }
    return;
  }
  if (kind === 'player' || kind === 'npc') {
    const step = Math.min(1, actor.move) * Math.sin(actor.walk) * r * .36;
    const c = Math.cos(facing), s = Math.sin(facing);
    for (const side of [-1, 1]) {
      const dx = side * r * .43, dz = side * step;
      box(out, x + c*dx-s*dz, base, z + s*dx+c*dz, r*.26, h*.40, r*.30, facing, WOOD);
    }
    box(out, x, base + h*.34, z, r*.78, h*.36, r*.48, facing, colors[0]);
    mesh(out, jewel, jewelFaces, x, base+h*.66, z, r*.56, h*.34, r*.49, facing, colors[1]);
    return;
  }
  mesh(out, jewel, jewelFaces, x, base, z, r, Math.max(.18,h), r*.86, facing, colors[0]);
}
