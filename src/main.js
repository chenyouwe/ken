import './style.css';
import { objects, scenes } from './story.js';

const saveKey = 'alone-quiz:v3';
const freshState = () => ({ scene: 'start', objectIndex: 0, muted: false });
let state = loadState();

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey));
    if (saved && Object.hasOwn(scenes, saved.scene)) {
      return { ...freshState(), ...saved };
    }

    const old = JSON.parse(localStorage.getItem('alone-quiz:v2'));
    if (old && Number.isInteger(old.step) && Array.isArray(old.answers)) {
      const [objectIndex = 0, approach, , , trust, , , opened, looked, erased] = old.answers;
      const matchingScenes = [
        'start', 'item', ['lamp', 'key', 'duck'][objectIndex] ?? 'lamp',
        approach === 0 ? 'leaveNote' : 'makeRule', 'roomNoise', 'roomStay',
        trust === 0 ? 'audit' : 'observe', 'evidence', 'openSheet',
        opened === 0 ? 'echo' : 'underDesk', looked === 1 ? 'seatDecision' : 'signature',
        erased === 1 ? 'blank' : 'shared',
      ];
      return { scene: matchingScenes[old.step + 1] ?? 'start', objectIndex, muted: Boolean(old.muted) };
    }
  } catch {
    // The test also works with storage disabled.
  }
  return freshState();
}

const heading = document.querySelector('#heading');
const detail = document.querySelector('#detail');
const card = document.querySelector('#card');
const answerList = document.querySelector('#answers');
const echoes = document.querySelector('#echoes');
const progress = document.querySelector('#progress');
const meter = document.querySelector('#meter');
const note = document.querySelector('#note');
const restart = document.querySelector('#restart');
const sound = document.querySelector('#sound');
const scare = document.querySelector('#scare');
const scareAnswer = document.querySelector('#scare-answer');

const alteredOptions = ['看看另一位答题者', '你的答卷尚未完成'];
const cues = {
  impact: { pitch: 110, filter: 3400, noise: .43, tone: .35, decay: 18 },
  scrape: { pitch: 250, filter: 4500, noise: .31, tone: .12, decay: 23 },
  knock: { pitch: 165, filter: 1350, noise: .19, tone: .27, decay: 38 },
};
let timers = [];
let audio;
let playingScare = false;
let echoAttempts = 0;
let firstKnock = false;

function later(callback, delay) {
  timers.push(window.setTimeout(callback, delay));
}

function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
}

function saveState() {
  try {
    localStorage.setItem(saveKey, JSON.stringify(state));
  } catch {
    // The test also works with storage disabled.
  }
}

function unlockAudio() {
  if (state.muted) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio ??= new Audio();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch {
    // The visual effect still works.
  }
}

function playCue(name) {
  if (state.muted || audio?.state !== 'running') return;
  const cue = cues[name];
  const length = Math.ceil(audio.sampleRate * .24);
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) {
    const time = index / audio.sampleRate;
    const phase = 2 * Math.PI * time * cue.pitch;
    const tone = Math.sin(phase) * .7 + Math.sin(phase * 3.1) * .3;
    const noise = (Math.random() * 2 - 1) * Math.exp(-time * 34);
    const envelope = Math.min(time / .002, 1) * Math.exp(-time * cue.decay);
    samples[index] = (cue.noise * noise + cue.tone * tone) * envelope;
  }
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cue.filter;
  filter.Q.value = .7;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(filter).connect(audio.destination);
  source.onended = () => {
    source.disconnect();
    filter.disconnect();
  };
  source.start();
}

function lockQuestion() {
  clearTimers();
  playingScare = true;
  answerList.inert = true;
  saveState();
}

function showSecondResponse(index) {
  lockQuestion();
  const selected = answerList.children[index];
  const marker = selected.querySelector('.marker').textContent;
  scareAnswer.textContent = `第二位答题者也选了 ${marker}`;
  selected.classList.add('pending');
  selected.querySelector('.answer-text').textContent = '正在提交…';
  later(() => {
    scare.hidden = false;
    playCue('impact');
  }, 260);
  later(() => {
    scare.dataset.phase = 'dark';
  }, 1060);
  later(() => render(true), 1280);
}

function showIntrusion(index) {
  lockQuestion();
  const selected = answerList.children[index];
  card.dataset.interruption = 'intrusion';
  selected.classList.add('hijacked');
  selected.querySelector('.answer-text').textContent = '我打开的是你这份。';
  selected.querySelector('.marker').textContent = '›';
  progress.textContent = '他人正在作答';
  detail.textContent = '第 04 题被另一位答题者重新打开。';
  playCue('scrape');
  later(() => render(true), 1600);
}

function showKnockReply(index) {
  lockQuestion();
  const selected = answerList.children[index];
  selected.classList.add('hijacked');
  selected.querySelector('.answer-text').textContent = '听见了。门没锁。';
  playCue('knock');
  later(() => render(true), 1050);
}

function repeatAnswer() {
  echoAttempts += 1;
  const selected = answerList.firstElementChild;
  const marker = selected.querySelector('.marker');
  const label = selected.querySelector('.answer-text');
  selected.classList.add('echo-stuck');
  marker.textContent = '…';
  if (echoAttempts === 1) return;

  const copy = document.createElement('p');
  copy.className = 'echo-option';
  copy.textContent = label.textContent;
  echoes.hidden = false;
  echoes.append(copy);

  if (echoAttempts === 3) {
    selected.classList.add('hijacked');
    marker.textContent = '›';
    label.textContent = '你按了三次。我听见了。';
    playCue('scrape');
  }
}

function choose(index) {
  if (playingScare) return;
  unlockAudio();
  const { choices, epilogue } = scenes[state.scene];
  const { next, effect } = choices[index];
  if (effect === 'echo' && echoAttempts < 3) {
    repeatAnswer();
    return;
  }
  if (effect === 'knockTwice' && !firstKnock) {
    firstKnock = true;
    const selected = answerList.children[index];
    selected.classList.add('echo-stuck');
    selected.querySelector('.marker').textContent = '…';
    playCue('knock');
    return;
  }

  if (epilogue) state = { ...freshState(), muted: state.muted };
  if (state.scene === 'item') state.objectIndex = index;
  state.scene = next;
  if (effect === 'eyes') {
    showSecondResponse(index);
  } else if (effect === 'intrusion') {
    showIntrusion(index);
  } else if (effect === 'knockTwice') {
    showKnockReply(index);
  } else {
    render(true);
  }
}

function render(focus = false) {
  clearTimers();
  playingScare = false;
  answerList.inert = false;
  echoAttempts = 0;
  firstKnock = false;
  echoes.hidden = true;
  echoes.replaceChildren();
  scare.hidden = true;
  delete scare.dataset.phase;
  delete card.dataset.interruption;
  saveState();

  const { number, title, detail: description, choices, epilogue } = scenes[state.scene];
  const object = objects[state.objectIndex] ?? objects[0];
  const opening = number === 0;
  document.body.dataset.mood = number < 5 ? 'normal' : 'uneasy';
  progress.textContent = opening ? '答题前' : epilogue ? '答题结束' : `${String(number).padStart(2, '0')} / 10`;
  meter.style.width = `${Math.max(number - 1, 0) * 10}%`;
  restart.hidden = opening;
  note.textContent = opening ? '互动短篇 · 含突发画面与音效' : '';
  sound.textContent = state.muted ? '声音关闭' : '声音开启';
  sound.setAttribute('aria-pressed', String(!state.muted));

  heading.textContent = title;
  detail.textContent = typeof description === 'function' ? description(object) : description;

  const buttons = choices.map(({ label: answer }, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    const label = document.createElement('span');
    label.className = 'answer-text';
    label.textContent = answer;
    if (choices.length > 1) {
      const marker = document.createElement('span');
      marker.className = 'marker';
      marker.setAttribute('aria-hidden', 'true');
      marker.textContent = String.fromCharCode(65 + index);
      button.append(marker);
    }
    button.append(label);
    button.addEventListener('click', () => choose(index));
    return button;
  });
  answerList.replaceChildren(...buttons);

  if (state.scene === 'roomNoise') {
    buttons.forEach((button, index) => later(() => {
      button.querySelector('.answer-text').textContent = alteredOptions[index];
      button.classList.add('altered');
    }, 1100 + index * 280));
  }

  if (epilogue) {
    if (state.scene === 'outside') {
      later(() => playCue('knock'), 1250);
      later(() => playCue('knock'), 1520);
    }
    later(() => {
      const reveal = document.createElement('p');
      reveal.className = 'report-extra';
      reveal.setAttribute('role', 'status');
      reveal.textContent = typeof epilogue === 'function' ? epilogue(object) : epilogue;
      answerList.before(reveal);
    }, 1750);
  }

  document.querySelector('.report-extra')?.remove();
  if (focus) heading.focus({ preventScroll: true });
}

sound.addEventListener('click', () => {
  if (playingScare) return;
  state.muted = !state.muted;
  unlockAudio();
  sound.textContent = state.muted ? '声音关闭' : '声音开启';
  sound.setAttribute('aria-pressed', String(!state.muted));
  saveState();
});

restart.addEventListener('click', () => {
  state = { ...freshState(), muted: state.muted };
  render(true);
});

render();
