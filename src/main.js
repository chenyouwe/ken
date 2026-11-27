import './style.css';

const SAVE_KEY = 'yuxiaoting-chat:v1';
const chat = document.querySelector('#chat');
const status = document.querySelector('#status');
const compose = document.querySelector('#compose');
const options = document.querySelector('#reply-options');
const replyMessage = document.querySelector('#reply-message');
const replyText = document.querySelector('#reply-text');
const reveal = document.querySelector('#reveal');
const history = document.querySelector('#history');
const warning = document.querySelector('#warning-message');
const reflection = document.querySelector('#reflection');
const actions = document.querySelector('#actions');
const result = document.querySelector('#result');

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

const initial = () => ({ phase: 'reply', reply: '', result: '' });
let state = initial();
let timer;
let reflectionTimer;
let touchStart = 0;

try {
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (saved && ['reply', 'waiting', 'history', 'typing', 'warning', 'done'].includes(saved.phase)
      && typeof saved.reply === 'string' && typeof saved.result === 'string') {
    state = saved;
  }
} catch {
  // The current session remains playable without storage.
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
  const showHistory = ['typing', 'warning', 'done'].includes(state.phase);
  const showWarning = ['warning', 'done'].includes(state.phase);

  replyMessage.hidden = !hasReply;
  replyText.textContent = state.reply;
  reveal.hidden = !['history', 'typing', 'warning', 'done'].includes(state.phase);
  history.hidden = !showHistory;
  warning.hidden = !showWarning;
  actions.hidden = state.phase !== 'warning';
  reflection.hidden = state.phase !== 'warning';
  result.hidden = state.phase !== 'done';
  result.textContent = state.result;
  compose.disabled = state.phase !== 'reply';
  compose.textContent = state.phase === 'reply' ? '写一条消息 ···' : '消息已发送';
  status.textContent = state.phase === 'typing' ? '余晓婷正在输入……' : '余晓婷';
  save();
}

function afterDelay(phase, milliseconds, callback) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (state.phase === phase) callback();
  }, milliseconds);
}

function showHistory() {
  if (state.phase !== 'history') return;
  state.phase = 'typing';
  render();
  chat.scrollTo({ top: 0, behavior: 'smooth' });
  afterDelay('typing', 10000, showWarning);
}

function showWarning() {
  state.phase = 'warning';
  render();
  clearTimeout(reflectionTimer);
  reflectionTimer = setTimeout(() => { reflection.hidden = true; }, 4500);
  if (navigator.vibrate) navigator.vibrate(100);
  chat.scrollTo({ top: chat.scrollHeight, behavior: 'smooth' });
}

function finish(text) {
  state.phase = 'done';
  state.result = text;
  render();
  chat.scrollTo({ top: chat.scrollHeight, behavior: 'smooth' });
}

compose.addEventListener('click', () => {
  options.hidden = !options.hidden;
});

options.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button || state.phase !== 'reply') return;
  state.reply = button.textContent;
  state.phase = 'waiting';
  options.hidden = true;
  render();
  afterDelay('waiting', 1800, () => {
    state.phase = 'history';
    render();
  });
});

document.querySelector('#view-history').addEventListener('click', showHistory);
chat.addEventListener('touchstart', (event) => {
  touchStart = event.touches[0].clientY;
}, { passive: true });
chat.addEventListener('touchend', (event) => {
  if (event.changedTouches[0].clientY - touchStart > 35) showHistory();
}, { passive: true });
chat.addEventListener('wheel', (event) => {
  if (event.deltaY < -20) showHistory();
}, { passive: true });

document.querySelector('#look').addEventListener('click', () => finish('车窗上掠过一道模糊的影子。列车驶入隧道，玻璃里只剩下你的倒影。\n\n未完待续'));
reflection.addEventListener('click', () => document.querySelector('#look').click());
document.querySelector('#ask').addEventListener('click', () => finish('你发送了「这三年，你去了哪里？」\n\n消息发出后，晓婷的头像暗了下去。\n\n未完待续'));
document.querySelector('#reset').addEventListener('click', () => {
  clearTimeout(timer);
  clearTimeout(reflectionTimer);
  state = initial();
  options.hidden = true;
  render();
  chat.scrollTop = 0;
});

render();
if (state.phase === 'waiting') {
  afterDelay('waiting', 1800, () => {
    state.phase = 'history';
    render();
  });
}
if (state.phase === 'typing') afterDelay('typing', 10000, showWarning);

if (state.phase === 'warning') reflectionTimer = setTimeout(() => { reflection.hidden = true; }, 4500);
