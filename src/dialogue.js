export const clueText = '你到了就回个点，我就睡了。';

export const dialogue = {
  identity: {
    choices: [
      { text: '真的是你吗？', replies: ['嗯。', '你那只橘猫玩偶，后来还放床头吗？'] },
      { text: '你这三年去哪了？', replies: ['我以为你会先骂我。', '萤萤，你现在安全吧？'] },
    ],
    freeReplies: ['是我，萤萤。', '你现在安全吗？'],
    next: 'absence',
    follow: ['你最后一次见到我，是什么时候？'],
  },
  absence: {
    choices: [
      { text: '三年前回老家的人是你。', replies: ['我那天没回去。', '我在家给你留了灯。'] },
      { text: '我给你打过很多电话。', replies: ['我也给你打过。', '那天晚上我还在等你回消息。'] },
    ],
    freeReplies: ['你说的是三年前那天吗？', '我那天一直在等你回消息。'],
    next: 'investigate',
    follow: ['等一下，我翻到了。'],
  },
  evidence: {
    choices: [
      { text: '把对照发给她', evidence: true, message: '你看这两条记录。内容和时间一样，可发的人不一样。', replies: ['我这里写着是我发的。', '我记得那晚等到天亮。'] },
      { text: '先问她那天在哪', message: '那天晚上，你在哪？', replies: ['在我们租的房子。', '你那边……也有人给你留灯吗？'] },
    ],
    freeReplies: ['我还在看那条消息。', '我记得那晚等到天亮。'],
    next: 'end',
  },
};

// Older saves may still be waiting for a reply at one of these rounds.
for (const round of ['wellbeing', 'meeting', 'home', 'memory']) {
  dialogue[round] = dialogue.absence;
}
