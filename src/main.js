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
const incomingCall = document.querySelector('#incoming-call');
const acceptCall = document.querySelector('#accept-call');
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
let touchStart = 0;

try {
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (saved && ['reply', 'waiting', 'history', 'typing', 'call', 'done'].includes(saved.phase)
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
  const showHistory = ['history', 'typing', 'call', 'done'].includes(state.phase);

  replyMessage.hidden = !hasReply;
  replyText.textContent = state.reply;
  reveal.hidden = !['history', 'typing', 'call', 'done'].includes(state.phase);
  history.hidden = !showHistory;
  incomingCall.hidden = state.phase !== 'call';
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

function showHistory(fromButton = false) {
  if (state.phase !== 'history') return;
  state.phase = 'typing';
  render();
  if (fromButton) chat.scrollBy({ top: -180, behavior: 'smooth' });
  afterDelay('typing', 5000, showCall);
}

function showCall() {
  state.phase = 'call';
  render();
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
    chat.scrollTop = chat.scrollHeight;
  });
});

document.querySelector('#view-history').addEventListener('click', () => showHistory(true));
chat.addEventListener('touchstart', (event) => {
  touchStart = event.touches[0].clientY;
}, { passive: true });
chat.addEventListener('touchmove', (event) => {
  if (event.touches[0].clientY - touchStart > 12) showHistory();
}, { passive: true });
chat.addEventListener('wheel', (event) => {
  if (event.deltaY < -20) showHistory();
}, { passive: true });

acceptCall.addEventListener('click', () => finish('通话接通了。画面暗了一瞬，声音还没有传来。\n\n未完待续'));
document.querySelector('#decline-call').addEventListener('click', () => finish('你拒绝了视频邀请。聊天窗口安静下来，余晓婷没有再发来消息。\n\n未完待续'));
document.querySelector('#reset').addEventListener('click', () => {
  clearTimeout(timer);
  state = initial();
  options.hidden = true;
  render();
  chat.scrollTop = 0;
});

render();
if (state.phase === 'history') chat.scrollTop = chat.scrollHeight;
if (state.phase === 'waiting') {
  afterDelay('waiting', 1800, () => {
    state.phase = 'history';
    render();
    chat.scrollTop = chat.scrollHeight;
  });
}
if (state.phase === 'typing') afterDelay('typing', 5000, showCall);
