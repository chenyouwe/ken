import './style.css';
import { story } from './story.js';
import dorm from './scenes/dorm.webp';
import apartment from './scenes/apartment.webp';
import leaving from './scenes/leaving.webp';
import search from './scenes/search.webp';
import empty from './scenes/empty.webp';
import subway from './subway.webp';

const images = { dorm, apartment, leaving, search, empty };

const SAVE_KEY = 'ken-original-opening:v1';
const opening = 'dorm';
const title = document.querySelector('#title');
const reader = document.querySelector('#reader');
const start = document.querySelector('#start');
const restart = document.querySelector('#restart');
const home = document.querySelector('#home');
const scene = document.querySelector('#scene');
const line = document.querySelector('#line');
const next = document.querySelector('#next');
const choices = document.querySelector('#choices');
const finish = document.querySelector('#finish');
const novel = document.querySelector('.novel');

let progress = { current: opening, observations: [] };
let hasSave = false;
try {
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (saved && Object.hasOwn(story, saved.current) && Array.isArray(saved.observations)) {
    progress = saved;
    hasSave = true;
  }
} catch {
  // The story remains playable if storage is unavailable.
}

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
    hasSave = true;
  } catch {
    // Reading continues for this session.
  }
}

function showTitle(focus = true) {
  reader.hidden = true;
  title.hidden = false;
  home.hidden = true;
  start.textContent = hasSave ? '继续阅读' : '开始阅读';
  restart.hidden = !hasSave;
  if (focus) start.focus();
}

function read(id) {
  progress.current = id;
  save();
  const beat = story[id];
  novel.style.setProperty('--scene-image', `url("${images[beat.image] || subway}")`);
  reader.classList.toggle('intro', Boolean(beat.intro));
  title.hidden = true;
  reader.hidden = false;
  home.hidden = false;
  scene.textContent = beat.scene;
  line.textContent = beat.text;
  next.hidden = !beat.next;
  finish.hidden = !beat.ending;
  choices.replaceChildren();

  for (const option of beat.choices ?? []) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = option.label;
    button.addEventListener('click', () => {
      progress.observations.push(option.memory);
      read(option.next);
    });
    choices.append(button);
  }

  if (beat.ending) finish.textContent = beat.ending + ' · 返回标题';
}

start.addEventListener('click', () => read(progress.current));
restart.addEventListener('click', () => {
  progress = { current: opening, observations: [] };
  read(opening);
});
home.addEventListener('click', () => showTitle());
finish.addEventListener('click', () => showTitle());
next.addEventListener('click', () => read(story[progress.current].next));
showTitle(false);

novel.addEventListener('click', (event) => {
  if (!reader.hidden && story[progress.current].intro && !event.target.closest('button')) {
    read(story[progress.current].next);
  }
});
