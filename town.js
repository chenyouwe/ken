import { createJoystick } from './games/joystick.js';
import { scenePath } from './catalog.js';
import { districts, height, locations, plaza, width } from './town-data.js';
import { paintTown } from './town-art.js';
import { readTown, saveTown } from './town-save.js';
import { currentQuest, journal } from './town-quest.js';

const viewport = document.querySelector('#viewport');
const world = document.querySelector('#world');
const labels = document.querySelector('#landmarks');
const walker = document.querySelector('#walker');
const enter = document.querySelector('#enter-scene');
const hint = document.querySelector('#town-hint');
const travel = document.querySelector('#fast-travel');
const objective = document.querySelector('#journal');
const center = { id: 'plaza', label: '中央广场', x: plaza.x, y: plaza.y, icon: '◆', color: '#7e694c' };
const places = [...locations, center];
const hotel = locations.find(location => location.id === 'phantomicus');
const plazaActions = {
  start: ['领取送货单', 'delivery'],
  repair: ['装上齿轮', 'done'],
  done: ['乘升降机去雾岭街'],
};
const saved = readTown();
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const player = {
  x: Number.isFinite(saved.x) ? clamp(saved.x, 28, width - 28) : plaza.x,
  y: Number.isFinite(saved.y) ? clamp(saved.y, 28, height - 28) : plaza.y + 49,
};
const pressed = new Set();
const movementKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'];
const joystick = createJoystick({ label: '小镇移动摇杆' });
const landmarkButtons = new Map();
const radius = 82;
let visited = new Set();
let target;
let nearby;
let quest;
let time = 0;

paintTown(document.querySelector('#terrain'));
document.querySelector('#town-controls').prepend(joystick.element);
if (matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints) document.body.classList.add('touch');
function place(element, x, y) {
  element.style.left = x + 'px';
  element.style.top = y + 'px';
}

for (const district of districts) {
  const label = document.createElement('span');
  label.className = 'district';
  label.textContent = district.name;
  place(label, district.x, district.y);
  labels.append(label);
}
for (const location of places) {
  const button = document.createElement('button');
  button.className = location === center ? 'landmark plaza' : 'landmark';
  button.type = 'button';
  button.style.setProperty('--site-color', location.color);
  button.setAttribute('aria-label', location.name ? location.label + ' · ' + location.name : location.label);
  const icon = document.createElement('span');
  icon.className = 'landmark-icon';
  icon.textContent = location.icon;
  icon.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'landmark-label';
  label.textContent = location.label;
  button.append(icon, label);
  place(button, location.x, location.y);
  button.addEventListener('click', () => {
    if (nearby === location) open();
    else target = { x: location.x, y: location.y + 47 };
  });
  labels.append(button);
  landmarkButtons.set(location.id, button);
}

function actionFor(place) {
  if (!place) return null;
  if (place === center) return plazaActions[quest] ?? null;
  if (place === hotel && quest === 'pickup') return ['拾起齿轮', 'repair'];
  return ['进入' + place.label];
}

function updateQuest() {
  quest = currentQuest();
  objective.textContent = journal[quest];
  updateEntrance(nearby);
}

function open() {
  const action = actionFor(nearby);
  if (!action) return;
  const [, next] = action;
  if (next) {
    saveTown({ quest: next });
    updateQuest();
  } else if (nearby === center) {
    Object.assign(player, { x: hotel.x, y: hotel.y + 56 });
    target = undefined;
    saveTown(player);
  } else {
    saveTown(player);
    location.assign(scenePath(nearby));
  }
}

function updateEntrance(place) {
  nearby = place;
  const action = actionFor(place);
  enter.hidden = !action;
  if (action) enter.textContent = action[0];
  const text = place?.name
    ? place.name + ' · ' + place.genre
    : '点地面行走，靠近地点后可以进入。';
  if (hint.textContent !== text) hint.textContent = text;
}
enter.addEventListener('click', open);
travel.addEventListener('click', () => {
  Object.assign(player, { x: plaza.x, y: plaza.y + 49 });
  target = undefined;
  saveTown(player);
});

window.addEventListener('keydown', event => {
  if (movementKeys.includes(event.code)) {
    pressed.add(event.code);
    event.preventDefault();
  }
  if (event.code === 'KeyE' && !event.repeat) open();
});
window.addEventListener('keyup', event => pressed.delete(event.code));
window.addEventListener('blur', () => pressed.clear());
window.addEventListener('pagehide', () => saveTown(player));
window.addEventListener('pageshow', () => {
  const ids = readTown().visited;
  visited = new Set(Array.isArray(ids) ? ids.filter(id => landmarkButtons.has(id)) : []);
  document.querySelector('#town-progress').textContent = '探访 ' + visited.size + ' / ' + locations.length;
  travel.hidden = visited.size < 4;
  for (const [id, button] of landmarkButtons) button.classList.toggle('visited', visited.has(id));
  nearby = undefined;
  updateQuest();
});
viewport.addEventListener('click', event => {
  if (event.detail === 0 || event.target.closest('button, #town-controls, #journal')) return;
  const box = world.getBoundingClientRect();
  target = { x: event.clientX - box.left, y: event.clientY - box.top };
});

function frame(now) {
  const dt = Math.min(.05, (now - (time || now)) / 1000);
  time = now;
  const held = (...codes) => Number(codes.some(code => pressed.has(code)));
  let x = held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA') + joystick.state.x;
  let y = held('ArrowDown', 'KeyS') - held('ArrowUp', 'KeyW') + joystick.state.y;
  if (x || y) target = undefined;
  if (target) {
    x = target.x - player.x;
    y = target.y - player.y;
    if (Math.hypot(x, y) < 8) {
      x = y = 0;
      target = undefined;
    }
  }
  const speed = 260 * dt / Math.max(1, Math.hypot(x, y));
  player.x = clamp(player.x + x * speed, 28, width - 28);
  player.y = clamp(player.y + y * speed, 28, height - 28);
  const cameraX = clamp(player.x - viewport.clientWidth / 2, 0, Math.max(0, width - viewport.clientWidth));
  const cameraY = clamp(player.y - viewport.clientHeight * .55, 0, Math.max(0, height - viewport.clientHeight));
  world.style.transform = `translate(${-cameraX}px, ${-cameraY}px)`;
  walker.style.transform = `translate(${player.x}px, ${player.y}px)`;
  walker.classList.toggle('walking', Boolean(x || y));
  let nearest;
  let distance = radius;
  for (const location of places) {
    const current = Math.hypot(location.x - player.x, location.y + 35 - player.y);
    if (current < distance) {
      nearest = location;
      distance = current;
    }
  }
  if (nearby !== nearest) updateEntrance(nearest);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
