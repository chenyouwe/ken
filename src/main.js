import './style.css';

const key = 'alone-quiz:v1';
const freshState = () => ({ step: -1, answers: [], correction: null, revised: false });
let state = freshState();

try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved && Number.isInteger(saved.step) && saved.step >= -1 && saved.step <= 8 && Array.isArray(saved.answers)) {
    state = saved;
  }
} catch {
  // The test also works with storage disabled.
}

const heading = document.querySelector('#heading');
const detail = document.querySelector('#detail');
const answerList = document.querySelector('#answers');
const progress = document.querySelector('#progress');
const meter = document.querySelector('#meter');
const note = document.querySelector('#note');
const restart = document.querySelector('#restart');
const card = document.querySelector('#card');

const objects = ['一盏小夜灯', '一把备用钥匙', '一只橡皮鸭'];

function getQuestions() {
  const object = state.answers[0] ?? objects[0];
  return [
    ['一个人住的第一天，你会先带什么回家？', '只选一样。', objects],
    ['如果把别人的吐司烤焦了，你怎么道歉？', '假设对方正在餐桌旁等。', ['重新烤一片', '刮掉黑的那面', '说这是烟熏风味']],
    ['冰箱半夜嗡嗡响。它最有可能在做什么？', '请选择你第一时间想到的答案。', ['制冷', '练习合唱', '和楼下的冰箱聊天']],
    ['凌晨有人敲门，你会怎么做？', '只敲了一下。', ['隔门问是谁', '从猫眼看', '关灯，等对方离开']],
    ['如果敲门声来自房间里面呢？', state.correction === 'restored' ? '上一题已恢复。门还是开着。' : '上一题已保存。门是你自己开的。', ['看房门', '看衣柜', '看身后的墙']],
    ['你刚搬进来时，带了什么？', `你刚才选了「${state.answers[4]}」。那里放着一件东西。`, [object, '我什么也没带', '我没搬进来']],
    ['你看到的是哪一句？', state.answers[5] === object ? '刚才，有人把你选的东西放回了门口。' : '记录里有另一份答案。它选了你第一次带来的东西。', ['我一个人在家。', '我以为我一个人在家。']],
    ['怎么处理这份测试结果？', state.answers[6] === '我一个人在家。' ? '受试人数已更新为 2。' : '系统正在确认另一位受试者。', ['封存结果', '清除记录']],
  ];
}

function render(focus = false) {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // A refresh is optional.
  }

  const { step, revised } = state;
  const ended = step === 8;
  const opening = step === -1;
  document.body.dataset.mood = step < 3 ? 'normal' : step < 5 ? 'uneasy' : 'dark';
  progress.textContent = opening ? '答题前' : ended ? '答题结束' : `${String(step + 1).padStart(2, '0')} / 08`;
  meter.style.width = `${Math.max(step, 0) / 8 * 100}%`;
  restart.hidden = opening;
  note.textContent = opening ? '互动短篇 · 含轻度恐怖' : '';
  card.classList.toggle('revised', revised);

  let question;
  if (opening) {
    question = ['你适合独处吗？', '八道题，测测你和一个人的房间有多合拍。', ['开始测试']];
  } else if (revised) {
    question = ['检测到答案不一致', `你选了「${state.answers[3]}」。\n已保存的答案：我已经开门了。`, ['恢复我的答案', '保留系统答案']];
  } else if (ended) {
    const kept = state.answers[7] === '封存结果';
    question = [
      kept ? '结果已封存' : '记录已清除',
      kept
        ? `下一位受试者已到门口。\n请把${state.answers[0]}留给她。`
        : `系统里已经没有你的记录了。\n门口还有${state.answers[0]}，记得拿走。`,
      ['再测一次'],
    ];
  } else {
    question = getQuestions()[step];
  }

  const [title, description, answers] = question;
  heading.textContent = title;
  detail.textContent = description;
  const buttons = answers.map((answer, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    const label = document.createElement('span');
    label.textContent = answer;
    if (answers.length > 1) {
      const marker = document.createElement('span');
      marker.className = 'marker';
      marker.setAttribute('aria-hidden', 'true');
      marker.textContent = String.fromCharCode(65 + index);
      button.append(marker);
    }
    button.append(label);
    button.addEventListener('click', () => choose(answer, index));
    return button;
  });
  answerList.replaceChildren(...buttons);
  if (focus) heading.focus({ preventScroll: true });
}

function choose(answer, index) {
  if (state.step === 8) {
    state = freshState();
    state.step = 0;
  } else if (state.revised) {
    state.correction = index === 0 ? 'restored' : 'system';
    state.revised = false;
    state.step += 1;
  } else if (state.step === 3) {
    state.answers[3] = answer;
    state.revised = true;
  } else {
    if (state.step >= 0) state.answers[state.step] = answer;
    state.step += 1;
  }
  render(true);
}

restart.addEventListener('click', () => {
  state = freshState();
  render(true);
});

render();
