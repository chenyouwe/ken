import './venues.css';
import { gamePath, games } from '../../../../catalog.js';
import type { Game } from '../game/game';
import { ui } from '../ui/store';
import { venues } from '../world/venues.js';

type Venue = typeof venues[number];
const edge = 2;
const labelRange = 27;

export function installVenues(game: Game): void {
  const labels = document.createElement('div');
  labels.className = 'venue-labels';
  const panel = document.createElement('section');
  panel.className = 'venue-stage';
  panel.hidden = true;
  panel.setAttribute('aria-label', '地点玩法');
  panel.innerHTML = `
    <header class="venue-toolbar">
      <button type="button" class="venue-back">← 返回荒野</button>
      <strong class="venue-title"></strong>
    </header>
    <div class="venue-loading" role="status"></div>
  `;
  const back = panel.querySelector<HTMLButtonElement>('.venue-back')!;
  const title = panel.querySelector<HTMLElement>('.venue-title')!;
  const originalApp = document.querySelector<HTMLElement>('#app')!;
  const loading = panel.querySelector<HTMLElement>('.venue-loading')!;
  document.body.append(labels, panel);

  const buttons = new Map<Venue, HTMLButtonElement>();
  let overlayFrame: HTMLIFrameElement | null = null;
  let active: Venue | null = null;
  let headingTo: Venue | null = null;
  let mustLeave: Venue | null = null;
  let loadTimer: ReturnType<typeof setTimeout> | undefined;

  const distance = (venue: Venue) => Math.hypot(game.player.x - venue.x, game.player.z - venue.z);
  const canEnter = () => game.started && !game.paused && !game.venueActive && !game.player.dead
    && game.world === game.overworld && !ui.open.value.length;

  function open(venue: Venue, addHistory: boolean): boolean {
    const scene = games.find(game => game.id === venue.id);
    if (!scene || !canEnter() || distance(venue) > edge) return false;
    headingTo = null;
    active = venue;
    mustLeave = venue;
    game.player.moveTo = null;
    game.input.release();
    game.save();
    game.venueActive = true;
    game.bus.emit('venue:active', true);
    if (addHistory) history.pushState({ brushwildVenue: venue.id }, '');
    labels.hidden = true;
    game.canvas.inert = true;
    originalApp.inert = true;
    panel.hidden = false;
    title.textContent = venue.name;
    loading.hidden = false;
    loading.textContent = '正在进入' + venue.name + '…';
    back.focus({ preventScroll: true });

    // Give the transition a painted frame before mounting any game resources.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (active !== venue || overlayFrame) return;
      const frame = document.createElement('iframe');
      overlayFrame = frame;
      frame.title = venue.name;
      const address = new URL(gamePath(scene), location.href);
      for (const [key, value] of new URLSearchParams(venue.launch)) address.searchParams.set(key, value);
      frame.src = address.href;
      frame.addEventListener('load', () => {
        if (overlayFrame !== frame) return;
        const documentUrl = frame.contentDocument?.URL;
        if (documentUrl === new URL('./', location.href).href) {
          exit();
          return;
        }
        clearTimeout(loadTimer);
        loading.hidden = true;
      });
      panel.append(frame);
      loadTimer = setTimeout(() => {
        loading.textContent = '加载时间较长。可以继续等待，或返回荒野重试。';
      }, 10000);
    }));
    return true;
  }

  function close(): void {
    if (!active) return;
    clearTimeout(loadTimer);
    overlayFrame?.remove();
    overlayFrame = null;
    active = null;
    panel.hidden = true;
    game.canvas.inert = false;
    originalApp.inert = false;
    game.input.release();
    game.venueActive = false;
    game.bus.emit('venue:active', false);
    game.resize();
  }

  function exit(): void {
    close();
    if (history.state?.brushwildVenue) history.back();
  }

  if (history.state?.brushwildVenue) history.replaceState(null, '');

  back.addEventListener('click', exit);
  window.addEventListener('popstate', () => {
    close();
    const id = history.state?.brushwildVenue;
    const venue = venues.find(place => place.id === id);
    if (venue && !open(venue, false)) history.replaceState(null, '');
  });
  window.addEventListener('pagehide', close);
  window.addEventListener('message', event => {
    if (event.origin === location.origin && overlayFrame && event.source === overlayFrame.contentWindow
      && event.data === 'tingbao:return-to-map') exit();
  });

  function walkTo(venue: Venue): void {
    if (open(venue, true) || !canEnter()) return;
    headingTo = venue;
    const player = game.player;
    player.target = null;
    player.pursue = false;
    player.queued = null;
    player.moveTo = { x: venue.x, z: venue.z };
  }

  for (const venue of venues) {
    const button = document.createElement('button');
    button.type = 'button';
    button.hidden = true;
    button.textContent = venue.name;
    button.addEventListener('click', () => walkTo(venue));
    labels.append(button);
    buttons.set(venue, button);
  }

  game.enterVenue = () => {
    const venue = venues.find(place => distance(place) <= edge);
    return venue ? open(venue, true) : false;
  };

  game.bus.on('begin', () => {
    mustLeave = venues.find(venue => venue.automatic && distance(venue) <= edge) ?? null;
  });

  game.bus.on('frame', () => {
    const possible = canEnter();
    labels.hidden = !possible;
    if (!possible) return;
    if (mustLeave && distance(mustLeave) > edge + .9) mustLeave = null;
    if (headingTo && distance(headingTo) <= edge) {
      if (open(headingTo, true)) return;
    }
    if (headingTo && !game.player.moveTo) headingTo = null;
    const automatic = venues.find(venue => venue.automatic && venue !== mustLeave && distance(venue) <= edge);
    if (automatic && open(automatic, true)) return;
    const canvas = game.canvas.getBoundingClientRect();
    for (const [venue, button] of buttons) {
      const nearby = distance(venue);
      const y = nearby <= labelRange ? game.world.surface(venue.x, venue.z) : 0;
      const point = nearby <= labelRange ? game.camera.project(venue.x, y + 2.3, venue.z) : null;
      button.hidden = !point || point.x < .075 || point.x > .925 || point.y < .07 || point.y > .9;
      if (point && !button.hidden) {
        button.classList.toggle('at-door', nearby <= edge);
        button.style.left = canvas.left + point.x * canvas.width + 'px';
        button.style.top = canvas.top + point.y * canvas.height + 'px';
      }
    }
  });
}
