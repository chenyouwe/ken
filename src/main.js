import './style.css';

const saveKey = 'alone-quiz:v2';
const freshState = () => ({ step: -1, answers: [], resistance: 0, muted: false, answeredEcho: false });
const finalStep = 10;
let state = freshState();

try {
  const saved = JSON.parse(localStorage.getItem(saveKey));
  if (saved && Number.isInteger(saved.step) && saved.step >= -1 && saved.step <= finalStep
      && Array.isArray(saved.answers) && Number.isInteger(saved.resistance)) {
    state = { ...freshState(), ...saved };
  }
} catch {
  // The test also works with storage disabled.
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

const objects = ['一盏小夜灯', '一把备用钥匙', '一只橡皮鸭'];
const notes = ['我出门了，饭在锅里。', '吐司烤坏了，你别吃。', '冰箱在跟你说话。'];
const noteReplies = [
  '「知道。你关门之后，我才去盛的。」',
  '「我把焦的那一面切下来了。碟子还在。」',
  '「我知道。可它说，你根本没有出过门。」',
];
const alteredOptions = ['隔壁没有住人', '答题房间还有一人', '对方已提交本题'];
const resistanceChoices = new Map([[4, 1], [5, 2], [7, 1], [8, 1]]);
const cues = {
  impact: { pitch: 110, filter: 3400, noise: .43, tone: .35, decay: 18 },
  scrape: { pitch: 250, filter: 4500, noise: .31, tone: .12, decay: 23 },
  knock: { pitch: 165, filter: 1350, noise: .19, tone: .27, decay: 38 },
};
let timers = [];
let audio;
let playingScare = false;
let echoAttempts = 0;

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

function questions() {
  const object = objects[state.answers[0]] ?? objects[0];
  const noteIndex = state.answers[2] ?? 0;
  const doubtful = state.resistance >= 2;
  let savePrompt = doubtful ? '第二位答题者没有同意与你合并。' : '另一份报告等你选完，再自动提交。';
  if (state.answeredEcho) {
    savePrompt = '对方在报告上写了两次「我一直都是一个人」。先听见敲击声的是谁？';
  } else if (state.answers[8] === 1) {
    savePrompt = '桌下只有一道往外拖的椅脚印。第二份报告的状态改成了「已离席」。';
  }
  return [
    ['搬进去的第一晚，你会给半夜起床的自己留什么？', '想象那是一套刚收拾好的小房子。', objects],
    ['吐司烤焦了，隔壁碰巧闻到味道。你会怎么解释？', '结果会用于评估你的应变能力。', ['承认忘了时间', '说是新口味', '问对方要不要续杯配烟熏吐司']],
    ['出门前，你会在桌上留哪张便签？', state.answers[1] === 0 ? '已记录，你倾向于解释清楚。' : '已记录，你擅长给意外命名。', notes],
    ['隔壁突然响了一声。你猜是什么掉了？', '请凭直觉选择。', ['遥控器', '晾衣架', '一只努力保持安静的猫']],
    ['你刚才听见的，是隔壁吗？', '两份答卷在同一秒提交。第二份答卷的地址和你相同。', ['可能是系统出错', '我家只有我一个人']],
    ['有人回了你留在桌上的话。', `你的便签「${notes[noteIndex]}」\n下面多了一行\n${noteReplies[noteIndex]}`, ['那是我写给自己的', '你是谁？', '你看见我出门了？']],
    ['请确认第二份答卷上的物品。', `它写着「${object}」。你在第一题填过同一样东西。`, ['它见过我放在哪里', '它只是照抄了我的答卷']],
    ['刚才那份答卷还在更新，你想打开吗？', doubtful ? '对方已看完你前面的解释，正在等你查看。' : '它只补写了一行。', ['打开', '让我先把这题做完']],
    ['现在，你还认为这里只有你一个人吗？', state.answers[7] === 0 ? '对方补了一行「刚才那声，是我把椅子往外挪了一点。」' : '对方把纸条推到桌沿。背面写着「听到了吗？刚才是椅子。」', ['我一直都是一个人', '先看看桌子底下']],
    ['请选择报告的保存方式。', savePrompt, ['分开保存', '只删除我的记录']],
  ];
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
  const step = state.step;
  if (step === 8 && index === 0) {
    if (echoAttempts < 3) {
      repeatAnswer();
      return;
    }
    state.answeredEcho = true;
  }
  if (step === finalStep) {
    state = { ...freshState(), muted: state.muted, step: 0 };
  } else {
    if (step >= 0) state.answers[step] = index;
    if (resistanceChoices.get(step) === index) state.resistance += 1;
    state.step += 1;
  }
  if (step === 3) {
    showSecondResponse(index);
  } else if (step === 7 && index === 0) {
    showIntrusion(index);
  } else {
    render(true);
  }
}

function render(focus = false) {
  clearTimers();
  playingScare = false;
  answerList.inert = false;
  echoAttempts = 0;
  echoes.hidden = true;
  echoes.replaceChildren();
  scare.hidden = true;
  delete scare.dataset.phase;
  delete card.dataset.interruption;
  saveState();

  const { step } = state;
  const opening = step === -1;
  const ended = step === finalStep;
  document.body.dataset.mood = step < 4 ? 'normal' : 'uneasy';
  progress.textContent = opening ? '答题前' : ended ? '答题结束' : `${String(step + 1).padStart(2, '0')} / 10`;
  meter.style.width = `${Math.max(step, 0) * 10}%`;
  restart.hidden = opening;
  note.textContent = opening ? '互动短篇 · 含突发画面与音效' : '';
  sound.textContent = state.muted ? '声音关闭' : '声音开启';
  sound.setAttribute('aria-pressed', String(!state.muted));

  const question = opening
    ? ['你适合独处吗？', '十道题，生成你的独居习惯报告。', ['开始测试']]
    : ended
      ? [state.answers[9] === 0 ? '报告已保存' : '你的记录已删除', '本次作答已结束。', ['再测一次']]
      : questions()[step];
  const [title, description, answers] = question;
  heading.textContent = title;
  detail.textContent = description;

  const buttons = answers.map((answer, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    const label = document.createElement('span');
    label.className = 'answer-text';
    label.textContent = answer;
    if (answers.length > 1) {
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

  if (step === 3) {
    buttons.forEach((button, index) => later(() => {
      button.querySelector('.answer-text').textContent = alteredOptions[index];
      button.classList.add('altered');
    }, 1100 + index * 280));
  }

  if (ended) {
    later(() => playCue('knock'), 1250);
    later(() => playCue('knock'), 1520);
    later(() => {
      const object = objects[state.answers[0]] ?? objects[0];
      const line = state.answers[9] === 0
        ? (state.resistance >= 2 ? `怎么分？${object}还放在我们中间。` : `另一份报告已签收。附带物品：${object}。`)
        : (state.resistance >= 2 ? '你走了，这份我还要填完。' : '另一位答题者还在填写。');
      const reveal = document.createElement('p');
      reveal.className = 'report-extra';
      reveal.setAttribute('role', 'status');
      reveal.textContent = line;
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
