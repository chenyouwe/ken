import './style.css';
import { conversations } from './history.js';
import { clueText, dialogue } from './dialogue.js';

const SAVE_KEY = 'yuxiaoting-chat:v1';
const chat = document.querySelector('#chat');
const status = document.querySelector('#status');
const compose = document.querySelector('#compose');
const options = document.querySelector('#reply-options');
const dialogueOptions = document.querySelector('#dialogue-options');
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
const evidenceMessage = document.querySelector('#evidence-message');
const evidenceButton = document.querySelector('#open-evidence');
const clueDay = document.querySelector('#clue-day');
const clueButtons = [...clueDay.querySelectorAll('[data-clue]')];
const clueDate = document.querySelector('#clue-date');
const oldCall = document.querySelector('#old-call');
const investigation = document.querySelector('#investigation');
const investigationTitle = document.querySelector('#investigation-title');
const investigationContent = document.querySelector('#investigation-content');
const investigationAction = document.querySelector('#investigation-action');
const investigationBar = document.querySelector('#investigation-bar');
const clueHint = document.querySelector('#clue-hint');
const playtestEnd = document.querySelector('#playtest-end');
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

clueDay.querySelector('[data-clue="point"]').textContent = clueText;
for (const row of clueDay.querySelectorAll('.message')) {
  row.append(replyMessage.querySelector('.avatar-button').cloneNode(true));
}

const initial = () => ({
  phase: 'reply', reply: '', result: '', messages: [], callAt: null,
  round: null, pending: [], nextRound: null, evidenceIndex: null,
  clueAttempts: 0, matched: false, accepted: null, oldCallChanged: false,
});
let state = initial();
let timer;
let callTimer;
let callEndTimer;
let audioContext;
let ringtoneTimer;
let dialogueTimer;
let dialogueOptionsOpen = false;
let subtitleTimers = [];
let investigationView;
let historyStart = conversations.length;

try {
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (saved && ['reply', 'waiting', 'history', 'typing', 'call', 'connected', 'dialogue', 'investigate', 'done'].includes(saved.phase)
      && typeof saved.reply === 'string' && typeof saved.result === 'string') {
    state = { ...initial(), ...saved,
      messages: Array.isArray(saved.messages) ? saved.messages.flatMap((message) => {
        if (typeof message === 'string') return [{ from: 'mine', text: message }];
        return message && ['mine', 'theirs'].includes(message.from) && typeof message.text === 'string' ? [message] : [];
      }) : [],
      pending: Array.isArray(saved.pending) ? saved.pending.filter((message) => message && ['mine', 'theirs'].includes(message.from) && typeof message.text === 'string') : [],
    };
  }
} catch {
  // The current session remains playable without storage.
}

if (state.phase === 'typing') state.phase = 'history';
if (state.phase === 'dialogue' && state.nextRound === 'end' && state.evidenceIndex === null) {
  state.nextRound = 'investigate';
}
const resumeCall = state.phase === 'connected';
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
  const showHistory = ['history', 'call', 'connected', 'dialogue', 'investigate', 'done'].includes(state.phase);

  replyMessage.hidden = !hasReply;
  replyText.textContent = state.reply;
  reveal.hidden = !['history', 'call', 'connected', 'dialogue', 'investigate', 'done'].includes(state.phase);
  history.hidden = !showHistory;
  incomingCall.hidden = !['call', 'connected'].includes(state.phase);
  callControls.hidden = state.phase === 'connected';
  callSubtitle.hidden = state.phase !== 'connected';
  callStatus.textContent = state.phase === 'connected' ? '通话中' : '邀请你进行语音通话';
  document.querySelector('.call-caption').textContent = state.phase === 'connected' ? '语音通话' : '语音邀请';
  result.hidden = !state.result;
  result.textContent = state.result;
  compose.readOnly = ['reply', 'investigate'].includes(state.phase);
  compose.placeholder = state.phase === 'reply' ? '点击选择回复' : '写一条消息';
  send.disabled = compose.readOnly || state.pending.length > 0 || !compose.value.trim();
  sentMessages.replaceChildren();
  for (const message of state.messages) {
    const row = document.createElement('div');
    row.className = `message ${message.from}`;
    const bubble = document.createElement(message.evidence ? 'button' : 'p');
    if (message.evidence) {
      bubble.type = 'button';
      bubble.className = 'evidence-card shared-evidence';
      bubble.addEventListener('click', () => openInvestigation('compare'));
    }
    bubble.textContent = message.evidence ? '聊天记录对照 · 查看 ↗' : message.text;
    const selector = message.from === 'mine' ? '#reply-message [data-open-own-moments]' : '[data-open-moments]';
    const avatar = document.querySelector(selector).cloneNode(true);
    if (message.from === 'mine') row.append(bubble, avatar);
    else row.append(avatar, bubble);
    sentMessages.append(row);
  }
  evidenceMessage.hidden = state.evidenceIndex === null;
  if (!evidenceMessage.hidden) {
    sentMessages.insertBefore(evidenceMessage, sentMessages.children[state.evidenceIndex] ?? null);
  }
  renderInvestigation();
  dialogueOptions.replaceChildren();
  const round = dialogue[state.round];
  dialogueOptions.hidden = !dialogueOptionsOpen || state.phase !== 'dialogue' || !round || state.pending.length > 0;
  if (!dialogueOptions.hidden) {
    for (const choice of round.choices) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = choice.text;
      dialogueOptions.append(button);
    }
  }
  status.textContent = state.pending.length ? '余晓婷正在输入……' : '余晓婷';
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
  for (const group of conversations.slice(start, historyStart)) {
    for (const text of group.lines) {
      const row = document.createElement('div');
      row.className = `message ${group.from}`;
      const bubble = document.createElement('p');
      bubble.textContent = text;
      const avatar = document.querySelector(group.from === 'theirs' ? '[data-open-moments]' : '#reply-message [data-open-own-moments]').cloneNode(true);
      if (group.from === 'theirs') row.append(avatar, bubble);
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

function unlockAudio() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    audioContext ||= new AudioContextClass();
    if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
  } catch {
    // The visual call remains available when audio is blocked.
  }
}

function playRingtone() {
  if (!audioContext || audioContext.state !== 'running') return;
  const start = audioContext.currentTime;
  [0, 0.18, 0.45, 0.63].forEach((offset, index) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = index % 2 ? 740 : 660;
    gain.gain.setValueAtTime(0.0001, start + offset);
    gain.gain.exponentialRampToValueAtTime(0.045, start + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.14);
    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(start + offset);
    oscillator.stop(start + offset + 0.15);
  });
}

function stopRingtone() {
  clearInterval(ringtoneTimer);
}

function showCall() {
  state.phase = 'call';
  render();
  playRingtone();
  stopRingtone();
  ringtoneTimer = setInterval(playRingtone, 2500);
  compose.blur();
  acceptCall.focus({ preventScroll: true });
  if (navigator.vibrate) navigator.vibrate(100);
}

function playPending() {
  clearTimeout(dialogueTimer);
  if (state.phase !== 'dialogue') return;
  if (!state.pending.length) {
    state.round = state.nextRound;
    state.nextRound = null;
    if (state.round === 'investigate') {
      state.phase = 'investigate';
      state.evidenceIndex = state.messages.length;
    } else if (state.round === 'end') {
      state.phase = 'done';
      state.oldCallChanged = state.evidenceIndex !== null;
    }
    render();
    chat.scrollTo({ top: chat.scrollHeight, behavior: 'smooth' });
    return;
  }
  dialogueTimer = setTimeout(() => {
    if (state.phase !== 'dialogue') return;
    state.messages.push(state.pending.shift());
    render();
    chat.scrollTo({ top: chat.scrollHeight, behavior: 'smooth' });
    playPending();
  }, 750);
}

function startConversation(accepted) {
  state.phase = 'dialogue';
  state.accepted = accepted;
  state.result = accepted ? '通话已断线。' : '你拒绝了语音邀请。';
  state.round = null;
  state.nextRound = 'identity';
  state.pending = (accepted
    ? ['刚才信号不好。', '你听得到我吗？']
    : ['是不是吓到你了？', '我只是想确认一下，是不是你。']
  ).map((text) => ({ from: 'theirs', text }));
  render();
  playPending();
}

function respond(message, selectedChoice) {
  const round = dialogue[state.round];
  if (state.phase !== 'dialogue' || !round || state.pending.length) return;
  dialogueOptionsOpen = false;
  state.messages.push({ from: 'mine', text: message, evidence: selectedChoice?.evidence === true });
  const replies = selectedChoice ? selectedChoice.replies : round.freeReplies;
  state.pending = replies.map((text) => ({ from: 'theirs', text }));
  for (const text of round.follow ?? []) state.pending.push({ from: 'theirs', text });
  if (state.round === 'evidence' && state.accepted === false) {
    state.pending.push({ from: 'theirs', text: '我还以为你接起来了。' });
  }
  state.round = null;
  state.nextRound = round.next;
  render();
  chat.scrollTo({ top: chat.scrollHeight, behavior: 'smooth' });
  playPending();
}

function renderInvestigation() {
  const searching = state.phase === 'investigate';
  for (const button of clueButtons) button.disabled = !searching;
  investigationBar.hidden = !searching;
  clueHint.textContent = state.matched
    ? '已找到对应消息，打开截图核对发送人。'
    : ['在原记录里找出与截图相同的消息。', '再找找文字完全一样的那条。'][state.clueAttempts]
      ?? '留意「回个点」这几个字。';
  oldCall.disabled = !state.oldCallChanged;
  oldCall.textContent = state.oldCallChanged ? '语音通话 · 已接通' : '语音通话 · 未接听';
  playtestEnd.hidden = !state.oldCallChanged;
}

function recordCard(title, sender) {
  const record = document.createElement('article');
  record.className = 'record-card';
  const heading = document.createElement('h3');
  heading.textContent = title;
  const time = document.createElement('p');
  time.className = 'record-date';
  time.textContent = clueDate.textContent;
  const author = document.createElement('p');
  author.className = 'record-author';
  author.textContent = sender;
  const avatar = document.querySelector(sender === '我发出' ? '#reply-message img' : '.identity img').cloneNode();
  author.prepend(avatar);
  const bubble = document.createElement('p');
  bubble.className = 'record-bubble';
  bubble.textContent = clueText;
  record.append(heading, time, author, bubble);
  return record;
}

function openInvestigation(view) {
  investigationView = view;
  investigationAction.hidden = true;
  investigationContent.replaceChildren();
  if (view === 'call') {
    investigationTitle.textContent = '旧通话记录';
    const summary = document.createElement('p');
    summary.textContent = clueDate.textContent + ' · 已接通';
    const subtitle = document.createElement('blockquote');
    subtitle.textContent = '萤萤，听得到吗？';
    investigationContent.append(summary, subtitle);
  } else if (view === 'compare') {
    investigationTitle.textContent = '对照聊天记录';
    const records = document.createElement('div');
    records.className = 'compare-records';
    records.append(recordCard('我的原记录', '我发出'), recordCard('晓婷的截图 · 会话 萤萤', '晓婷发出'));
    investigationContent.append(records);
    investigationAction.hidden = state.phase !== 'investigate';
    investigationAction.textContent = '发送人不同';
  } else {
    investigationTitle.textContent = '旧聊天截图';
    investigationContent.append(recordCard('晓婷的截图 · 会话 萤萤', '晓婷发出'));
    investigationAction.hidden = false;
    investigationAction.textContent = '对照原记录';
  }
  if (!investigation.open) investigation.showModal();
}

function openEvidence() {
  openInvestigation(state.matched ? 'compare' : 'snapshot');
}

evidenceButton.addEventListener('click', openEvidence);
document.querySelector('#reopen-evidence').addEventListener('click', openEvidence);
oldCall.addEventListener('click', () => openInvestigation('call'));
document.querySelector('#open-changed-call').addEventListener('click', () => openInvestigation('call'));
clueDay.addEventListener('click', (event) => {
  const candidate = event.target.closest('[data-clue]');
  if (!candidate || state.phase !== 'investigate') return;
  if (candidate.dataset.clue === 'point') {
    state.matched = true;
    save();
    openInvestigation('compare');
    renderInvestigation();
  } else {
    state.clueAttempts = Math.min(state.clueAttempts + 1, 2);
    save();
    renderInvestigation();
  }
});

investigationAction.addEventListener('click', () => {
  investigation.close();
  if (investigationView === 'snapshot') {
    clueDay.scrollIntoView({ block: 'start' });
    clueButtons[0].focus({ preventScroll: true });
    return;
  }

  if (state.phase !== 'investigate' || !state.matched) return;
  state.phase = 'dialogue';
  state.round = 'evidence';
  render();
  chat.scrollTo({ top: chat.scrollHeight, behavior: 'smooth' });
  compose.focus({ preventScroll: true });
});

dialogueOptions.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const round = dialogue[state.round];
  const choice = round?.choices.find((item) => item.text === button.textContent);
  if (choice) respond(choice.message ?? choice.text, choice);
});

compose.addEventListener('click', () => {
  if (state.phase === 'reply') options.hidden = !options.hidden;
  if (state.phase === 'dialogue' && dialogue[state.round] && !state.pending.length) {
    dialogueOptionsOpen = true;
    render();
  }
});
document.addEventListener('pointerdown', (event) => {
  if (!dialogueOptionsOpen || event.target.closest('#dialogue-options, #compose')) return;
  dialogueOptionsOpen = false;
  dialogueOptions.hidden = true;
});
compose.addEventListener('input', () => {
  if (compose.value.trim()) {
    dialogueOptionsOpen = false;
    dialogueOptions.hidden = true;
  }
  send.disabled = compose.readOnly || state.pending.length > 0 || !compose.value.trim();
});
function sendMessage() {
  const message = compose.value.trim();
  if (compose.readOnly || !message) return;
  if (state.phase === 'dialogue' && state.pending.length) return;
  compose.value = '';
  if (state.phase === 'dialogue') {
    respond(message);
    return;
  }
  state.messages.push({ from: 'mine', text: message });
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
  unlockAudio();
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
  stopRingtone();
  state.phase = 'connected';
  render();
  callSubtitle.textContent = '喂……';
  if ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window) {
    const speech = new SpeechSynthesisUtterance('喂……喂……喂……萤萤，听得到吗？');
    const voices = window.speechSynthesis.getVoices();
    const chineseVoices = voices.filter((voice) => /^zh[-_]/i.test(voice.lang));
    speech.voice = chineseVoices.find((voice) => /xiaoxiao|tingting|female|女/i.test(voice.name))
      || chineseVoices[0] || null;
    speech.lang = 'zh-CN';
    speech.rate = 0.95;
    speech.pitch = 1.15;
    window.speechSynthesis.speak(speech);
  }
  subtitleTimers = [
    setTimeout(() => { callSubtitle.textContent = '喂……喂……'; }, 800),
    setTimeout(() => { callSubtitle.textContent = '喂……喂……喂……'; }, 1600),
    setTimeout(() => { callSubtitle.textContent = '萤萤，听得到吗？'; }, 2500),
  ];
  callEndTimer = setTimeout(() => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    startConversation(true);
  }, 5500);
});
document.querySelector('#decline-call').addEventListener('click', () => {
  stopRingtone();
  startConversation(false);
});
document.querySelector('#reset').addEventListener('click', () => {
  clearTimeout(timer);
  clearTimeout(callTimer);
  clearTimeout(callEndTimer);
  stopRingtone();
  clearTimeout(dialogueTimer);
  subtitleTimers.forEach(clearTimeout);
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  if (investigation.open) investigation.close();
  evidenceMessage.remove();
  state = initial();
  options.hidden = true;
  dialogueOptionsOpen = false;
  dialogueOptions.hidden = true;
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
if (resumeCall) startConversation(true);
else if (state.phase === 'dialogue') playPending();
if (['investigate', 'done'].includes(state.phase)) chat.scrollTop = chat.scrollHeight;
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) scheduleCall();
});
