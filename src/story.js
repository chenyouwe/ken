export const story = {
  backstage: {
    speaker: '超级女声 · 后台',
    text: '幕布外传来掌声。厉娜低头把手里的歌词折了又折。',
    next: 'look',
  },
  look: {
    speaker: '厉娜',
    text: '许飞，你怎么一直看着我？',
    next: 'smile',
  },
  smile: {
    speaker: '许飞',
    text: '许飞愣了一下，突然笑起来。',
    next: 'encouragement',
  },
  encouragement: {
    speaker: '许飞',
    text: '厉娜，你要加油。',
    next: 'answer',
  },
  answer: {
    speaker: '厉娜',
    text: '……好。那你在这儿等我。',
    next: 'curtain',
  },
  curtain: {
    speaker: '超级女声 · 后台',
    text: '有人在幕布边喊厉娜的名字。她把折好的歌词递给许飞，转身走进灯光里。',
    ending: '第一幕完 · 候场',
  },
};
