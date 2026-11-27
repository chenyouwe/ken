export const story = {
  arrival: {
    speaker: '林照',
    text: '雨把末班车的灯拖得很长。我刚收好吉他，就听见身后有人喊我。',
    next: 'name',
  },
  name: {
    speaker: '沈遥',
    text: '林照。你还是会坐在车站最靠里的位置。',
    next: 'recognize',
  },
  recognize: {
    speaker: '林照',
    text: '我认得她把“照”字念轻的习惯。六年了，原来耳朵比我记性好。',
    next: 'blue',
  },
  blue: {
    speaker: '沈遥',
    text: '今天演出的最后一首，我听到了。你把结尾改了。',
    next: 'question',
  },
  question: {
    speaker: '林照',
    text: '嗯。以前写不下去的那两句，去年补上了。',
    next: 'invitation',
  },
  invitation: {
    speaker: '沈遥',
    text: '末班车还有七分钟。站外有家店还亮着灯。要走过去吗？',
    choices: [
      { label: '把吉他背上，和她去喝杯热的', next: 'coffee' },
      { label: '留在站台，把当年的事问清楚', next: 'stay' },
    ],
  },
  coffee: {
    speaker: '林照',
    text: '店里有热柠檬吗？你以前一喝咖啡，回去就睡不着。',
    next: 'coffeeReply',
  },
  coffeeReply: {
    speaker: '沈遥',
    text: '有。你也可以把那两句唱给我听。这回我坐近一点。',
    next: 'underUmbrella',
  },
  underUmbrella: {
    speaker: '林照',
    text: '她撑开伞，往我这边偏了一点。我伸手，把伞柄扶正。',
    ending: '序章完 · 同一把伞',
  },
  stay: {
    speaker: '林照',
    text: '我想先问一件事。那天你走的时候，怎么只把钥匙留下了？',
    next: 'stayReply',
  },
  stayReply: {
    speaker: '沈遥',
    text: '我在你门口站了二十分钟。我怕你开门留我，也怕你开门说好。',
    next: 'nextTrain',
  },
  nextTrain: {
    speaker: '林照',
    text: '末班车开走了。我把身边放吉他的地方空出来。她坐下，开始讲那天的事。',
    ending: '序章完 · 七分钟以后',
  },
};
