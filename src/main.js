import './style.css';
import { story } from './story.js';

const SAVE_KEY = 'before-the-rain-stops:v1';
const opening = 'arrival';

const title = document.querySelector('#title');
const reader = document.querySelector('#reader');
const start = document.querySelector('#start');
const home = document.querySelector('#home');
const speaker = document.querySelector('#speaker');
const line = document.querySelector('#line');
const next = document.querySelector('#next');
const choices = document.querySelector('#choices');
const finish = document.querySelector('#finish');

let saved;
try {
  const stored = localStorage.getItem(SAVE_KEY);
  if (Object.hasOwn(story, stored)) saved = stored;
} catch {
  // Reading remains available when the browser blocks local storage.
}

let current = opening;

function showTitle(focus = true) {
  reader.hidden = true;
  title.hidden = false;
  home.hidden = true;
  start.textContent = saved ? '继续阅读' : '开始阅读';
  if (focus) start.focus();
}

function read(id, focus = true) {
  current = id;
  const beat = story[id];
  saved = beat.ending ? undefined : id;
  try {
    if (saved) localStorage.setItem(SAVE_KEY, saved);
    else localStorage.removeItem(SAVE_KEY);
  } catch {
    // Keep the current session usable.
  }

  title.hidden = true;
  reader.hidden = false;
  home.hidden = false;
  speaker.textContent = beat.ending || beat.speaker;
  line.textContent = beat.text;
  next.hidden = !beat.next;
  finish.hidden = !beat.ending;
  choices.replaceChildren();

  for (const option of beat.choices ?? []) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = option.label;
    button.addEventListener('click', () => read(option.next));
    choices.append(button);
  }

  if (focus) {
    if (beat.next) next.focus({ preventScroll: true });
    else if (beat.ending) finish.focus({ preventScroll: true });
    else choices.firstElementChild.focus({ preventScroll: true });
  }
}

start.addEventListener('click', () => read(saved || opening));
home.addEventListener('click', () => showTitle());
finish.addEventListener('click', () => showTitle());
next.addEventListener('click', () => read(story[current].next));
showTitle(false);
