import './style.css';
import { conversations } from './history.js';

const SAVE_KEY = 'yuxiaoting-chat:v1';
const chat = document.querySelector('#chat');
const status = document.querySelector('#status');
const compose = document.querySelector('#compose');
const options = document.querySelector('#reply-options');
const replyMessage = document.querySelector('#reply-message');
const replyText = document.querySelector('#reply-text');
const reveal = document.querySelector('#reveal');
const history = document.querySelector('#history');
const incomingCall = document.querySelector('#incoming-call');
const acceptCall = document.querySelector('#accept-call');
const result = document.querySelector('#result');
const sentMessages = document.querySelector('#sent-messages');
const send = document.querySelector('#send');
const features = document.querySelector('#features');
const featurePanel = document.querySelector('#feature-panel');
const moments = document.querySelector('#moments');
const callSubtitle = document.querySelector('#call-subtitle');
const callControls = document.querySelector('#call-controls');
const callStatus = document.querySelector('.call-status');

function monthsBeforeToday(months, dayOffset = 0) {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth() - months;
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(today.getDate(), lastDay) + dayOffset);
}

function dateLabel(date) {
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

document.querySelectorAll('[data-months-ago]').forEach((element) => {
  const offset = Number(element.dataset.daysAfter || 0) - Number(element.dataset.daysBefore || 0);
  element.textContent = `${dateLabel(monthsBeforeToday(Number(element.dataset.monthsAgo), offset))} ${element.dataset.time}`;
});
document.querySelector('#last-date').textContent = dateLabel(monthsBeforeToday(3));
document.querySelector('#today-date').textContent = dateLabel(new Date());

const initial = () => ({ phase: 'reply', reply: '', result: '', messages: [], callAt: null });
let state = initial();
let timer;
let callTimer;
let callEndTimer;
let subtitleTimers = [];
let historyStart = conversations.length;

try {
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (saved && ['reply', 'waiting', 'history', 'typing', 'call', 'connected', 'done'].includes(saved.phase)
      && typeof saved.reply === 'string' && typeof saved.result === 'string') {
    state = { ...initial(), ...saved, messages: Array.isArray(saved.messages) ? saved.messages.filter((message) => typeof message === 'string') : [] };
  }
} catch {
  // The current session remains playable without storage.
}

if (state.phase === 'typing') state.phase = 'history';
if (state.phase === 'connected') {
  state.phase = 'done';
  state.result = '通话已断线。';
}
if (['waiting', 'history'].includes(state.phase) && !Number.isFinite(state.callAt)) {
  state.callAt = Date.now() + 10000;
}

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // The current session remains playable without storage.
  }
}

function render() {
  const hasReply = state.phase !== 'reply';
  const showHistory = ['history', 'call', 'connected', 'done'].includes(state.phase);

  replyMessage.hidden = !hasReply;
  replyText.textContent = state.reply;
  reveal.hidden = !['history', 'call', 'connected', 'done'].includes(state.phase);
  history.hidden = !showHistory;
  incomingCall.hidden = !['call', 'connected'].includes(state.phase);
  callControls.hidden = state.phase === 'connected';
  callSubtitle.hidden = state.phase !== 'connected';
  callStatus.textContent = state.phase === 'connected' ? '通话中' : '邀请你进行语音通话';
  document.querySelector('.call-caption').textContent = state.phase === 'connected' ? '语音通话' : '语音邀请';
  result.hidden = state.phase !== 'done';
  result.textContent = state.result;
  compose.readOnly = state.phase === 'reply';
  compose.placeholder = state.phase === 'reply' ? '点击选择回复' : '写一条消息';
  send.disabled = state.phase === 'reply' || !compose.value.trim();
  sentMessages.replaceChildren();
  for (const message of state.messages) {
    const row = document.createElement('div');
    row.className = 'message mine';
    const bubble = document.createElement('p');
    bubble.textContent = message;
    const avatar = document.querySelector('#reply-message [data-open-own-moments]').cloneNode(true);
    row.append(bubble, avatar);
    sentMessages.append(row);
  }
  status.textContent = '余晓婷';
  save();
}

function afterDelay(phase, milliseconds, callback) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (state.phase === phase) callback();
  }, milliseconds);
}

function loadOlder() {
  if (historyStart === 0) return;
  const previousHeight = chat.scrollHeight;
  const previousTop = chat.scrollTop;
  const start = Math.max(0, historyStart - 10);
  const batch = document.createDocumentFragment();
  const date = document.createElement('p');
  date.className = 'timestamp';
  date.textContent = dateLabel(monthsBeforeToday(36, -5 - (conversations.length - start) * 2));
  batch.append(date);
  for (const pair of conversations.slice(start, historyStart)) {
    for (const [index, text] of pair.entries()) {
      const row = document.createElement('div');
      row.className = index === 0 ? 'message theirs' : 'message mine';
      const bubble = document.createElement('p');
      bubble.textContent = text;
      const avatar = document.querySelector(index === 0 ? '[data-open-moments]' : '#reply-message [data-open-own-moments]').cloneNode(true);
      if (index === 0) row.append(avatar, bubble);
      else row.append(bubble, avatar);
      batch.append(row);
    }
  }
  history.prepend(batch);
  historyStart = start;
  chat.scrollTop = previousTop + chat.scrollHeight - previousHeight;
}

function showHistory() {
  if (state.phase === 'reply' || state.phase === 'waiting') return;
  chat.scrollBy({ top: -180, behavior: 'smooth' });
}

function scheduleCall() {
  clearTimeout(callTimer);
  if (!['waiting', 'history'].includes(state.phase)) return;
  const remaining = Math.max(0, state.callAt - Date.now());
  callTimer = setTimeout(() => {
    if (['waiting', 'history'].includes(state.phase)) showCall();
  }, remaining);
}

function showCall() {
  state.phase = 'call';
  render();
  compose.blur();
  acceptCall.focus({ preventScroll: true });
  if (navigator.vibrate) navigator.vibrate(100);
}

function finish(text) {
  state.phase = 'done';
  state.result = text;
  render();
  chat.scrollTo({ top: chat.scrollHeight, behavior: 'smooth' });
}

compose.addEventListener('click', () => {
  if (state.phase === 'reply') options.hidden = !options.hidden;
});
compose.addEventListener('input', () => {
  send.disabled = !compose.value.trim();
});
function sendMessage() {
  const message = compose.value.trim();
  if (state.phase === 'reply' || !message) return;
  state.messages.push(message);
  compose.value = '';
  render();
  chat.scrollTo({ top: chat.scrollHeight, behavior: 'smooth' });
}
send.addEventListener('click', sendMessage);
compose.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    sendMessage();
  }
});
features.addEventListener('click', () => {
  featurePanel.hidden = !featurePanel.hidden;
  features.setAttribute('aria-expanded', String(!featurePanel.hidden));
});
document.querySelector('.app').addEventListener('click', (event) => {
  const friend = event.target.closest('[data-open-moments]');
  const own = event.target.closest('[data-open-own-moments]');
  if (!friend && !own) return;
  const isOwn = Boolean(own);
  document.querySelector('#friend-moments').hidden = isOwn;
  document.querySelector('#own-moments').hidden = !isOwn;
  document.querySelector('#moments-owner').textContent = isOwn ? '我' : '余晓婷';
  const source = document.querySelector(isOwn ? '#reply-message img' : '.identity img');
  document.querySelector('#moments-avatar').src = source.src;
  moments.hidden = false;
  document.querySelector('#close-moments').focus();
});
document.querySelector('#close-moments').addEventListener('click', () => {
  moments.hidden = true;
  document.querySelector('[data-open-moments]').focus();
});

options.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button || state.phase !== 'reply') return;
  state.reply = button.textContent;
  state.phase = 'waiting';
  state.callAt = Date.now() + 10000;
  options.hidden = true;
  render();
  scheduleCall();
  afterDelay('waiting', 1800, () => {
    state.phase = 'history';
    render();
    chat.scrollTop = chat.scrollHeight;
  });
});

document.querySelector('#view-history').addEventListener('click', showHistory);
chat.addEventListener('scroll', () => {
  if (!history.hidden && chat.scrollTop < 100) loadOlder();
}, { passive: true });

acceptCall.addEventListener('click', () => {
  state.phase = 'connected';
  render();
  callSubtitle.textContent = '喂……';
  if ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window) {
    const speech = new SpeechSynthesisUtterance('喂……喂……晶晶');
    speech.lang = 'zh-CN';
    speech.rate = 0.8;
    window.speechSynthesis.speak(speech);
  }
  subtitleTimers = [
    setTimeout(() => { callSubtitle.textContent = '喂……喂……'; }, 900),
    setTimeout(() => { callSubtitle.textContent = '喂……喂……晶晶……'; }, 1800),
  ];
  callEndTimer = setTimeout(() => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    finish('通话已断线。');
  }, 2800);
});
document.querySelector('#decline-call').addEventListener('click', () => finish('你拒绝了语音邀请。'));
document.querySelector('#reset').addEventListener('click', () => {
  clearTimeout(timer);
  clearTimeout(callTimer);
  clearTimeout(callEndTimer);
  subtitleTimers.forEach(clearTimeout);
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  state = initial();
  options.hidden = true;
  featurePanel.hidden = true;
  features.setAttribute('aria-expanded', 'false');
  moments.hidden = true;
  compose.value = '';
  render();
  chat.scrollTop = 0;
});

loadOlder();
render();
if (state.phase === 'history') chat.scrollTop = chat.scrollHeight;
if (state.phase === 'waiting') {
  afterDelay('waiting', 1800, () => {
    state.phase = 'history';
    render();
    chat.scrollTop = chat.scrollHeight;
  });
}
scheduleCall();
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) scheduleCall();
});
