const houseDistance = 19.5;
const houseDoorDistance = houseDistance - 3.7;

function townHouse(id, name, angle) {
  const radians = angle * Math.PI / 180;
  return {
    id, name, x: Math.cos(radians) * houseDoorDistance, z: Math.sin(radians) * houseDoorDistance,
    marker: 'house', automatic: false, launch: '',
  };
}

function landmark(id, name, x, z, marker, automatic = false, launch = '') {
  return { id, name, x, z, marker, automatic, launch };
}

export const venues = [
  landmark('little-city', '设计院', 0, -17, 'design', true, 'design=1'),
  townHouse('puzzling-potions', '炼药铺', 27),
  townHouse('phantomicus', '幽灵旅馆', 63),
  townHouse('personality-quiz', '深夜调查室', 117),
  townHouse('kuzushi', '格斗道场', 153),
  townHouse('stolen-sword', '剑术馆', 207),
  townHouse('lost-robot', '机器人站', 243),
  townHouse('fly-in-kit', '飞行邮局', 297),
  townHouse('bubbo-bubbo', '泡泡水塔', 333),
  landmark('red-clay-chase', '红土车场', 31, 0, 'signpost', true, 'start=0'),
  landmark('night-run', '夜班车站', 0, 31, 'signpost', true, 'solo'),
  landmark('worm-rider', '沙虫渡口', -31, 0, 'signpost', true, 'start=1'),
  landmark('ink-flight', '山坡跑道', 25, -21, 'tent'),
  landmark('dante', '地底机关', -24, -21, 'pillar'),
  landmark('dwarfs', '矮人矿场', -22, 24, 'tent'),
];

export function venueStructures() {
  return venues.flatMap(venue => {
    if (venue.marker === 'house') return [];
    if (venue.marker === 'design') {
      return [{ id: 'house', x: 0, z: -21, rot: 0, seed: .72, scale: 1.12 }];
    }
    const distance = Math.hypot(venue.x, venue.z);
    return [{
      id: venue.marker, x: venue.x + 2.8 * venue.x / distance, z: venue.z + 2.8 * venue.z / distance,
      rot: Math.atan2(venue.x, -venue.z),
    }];
  });
}
