function question(number, title, detail, choices) {
  return {
    number,
    title,
    detail,
    choices: choices.map(([label, next, effect]) => ({ label, next, effect })),
  };
}

function ending(title, detail, epilogue) {
  return { ...question(11, title, detail, [['再测一次', 'item']]), epilogue };
}

export const objects = ['一盏小夜灯', '一把备用钥匙', '一只橡皮鸭'];

export const scenes = {
  start: question(0, '你适合独处吗？', '十道题，生成你的独居习惯报告。', [
    ['开始测试', 'item'],
  ]),
  item: question(1, '搬进去的第一晚，你会给半夜起床的自己留什么？', '想象那是一套刚收拾好的小房子。', [
    [objects[0], 'lamp'],
    [objects[1], 'key'],
    [objects[2], 'duck'],
  ]),
  lamp: question(2, '小夜灯一熄，走廊另一头就有人把灯打开。你会怎么办？', '新租的房子，开关还没认全。', [
    ['明早留张便签，问问是谁', 'leaveNote'],
    ['先定个规矩，夜里别开那盏灯', 'makeRule'],
  ]),
  key: question(2, '你把备用钥匙藏在哪儿？', '门锁得转两圈，钥匙却只有一把。', [
    ['门外的花盆底下，留张便签', 'leaveNote'],
    ['屋里的抽屉，再给自己定条规矩', 'makeRule'],
  ]),
  duck: question(2, '你把橡皮鸭摆在水池边。第二天，它转过去对着门。', '你原本只是想给屋里添点东西。', [
    ['留个便签，给动过它的人', 'leaveNote'],
    ['添一条合租公约，别随便动鸭子', 'makeRule'],
  ]),
  leaveNote: question(3, '你要在便签上写什么？', '便签贴在门上，外面的人也能读。', [
    ['到了就敲两下。', 'doorNoise'],
    ['坐一会儿吧，椅子没收。', 'roomNoise'],
  ]),
  makeRule: question(3, '你会把哪条规矩放在第一行？', '先写第一条，剩下的等有人住进来再商量。', [
    ['进门前先敲两下。', 'doorNoise'],
    ['我不在家，也只准坐自己的椅子。', 'roomNoise'],
  ]),
  doorNoise: question(4, '外面敲了两下。你要怎么回应？', '门把手还没动。', [
    ['敲两下回去', 'doorReply', 'knockTwice'],
    ['先贴着门听', 'doorListen'],
  ]),
  roomNoise: question(4, '桌下响了一声。你要低头吗？', '就像有人把椅子往外挪了一点。', [
    ['低头看', 'roomLook', 'eyes'],
    ['继续填问卷', 'roomStay'],
  ]),
  doorReply: question(5, '门外的人说，今天轮到你在外面。你想问什么？', '它说话时，门里的把手动了一下。', [
    ['你是怎么进去的？', 'invite'],
    ['把刚才两次点击的记录给我看', 'audit'],
  ]),
  doorListen: question(5, '门缝另一头也贴着一只耳朵。你还会出声吗？', '你刚屏住呼吸，它也停了。', [
    ['问问它在等谁', 'invite'],
    ['别出声，再等一下', 'observe'],
  ]),
  roomLook: question(5, '桌子另一边有双袜子。你认得吗？', '左脚的袜口卷了两道，像你自己的穿法。', [
    ['叫对方出来', 'invite'],
    ['先看它会不会动', 'observe'],
  ]),
  roomStay: question(5, '两份答卷同时提交。哪份是你的？', '刚才你一直在看屏幕，可提交键凹下去两次。', [
    ['先比对两份记录', 'audit'],
    ['把手拿开，看它还会不会再填', 'observe'],
  ]),
  invite: question(6, '对方问，能不能留个位子。', '它把「有人吗」改成了「有空位吗」。', [
    ['你可以坐我对面', 'seat'],
    ['算了，你还是先出去', 'boundary'],
  ]),
  observe: question(6, '你停了手，另一份答卷也停了。要试它一次吗？', '它的输入光标还在闪。', [
    ['把椅子往对面推一点', 'seat'],
    ['故意按错，看看它会不会跟着选', 'evidence'],
  ]),
  audit: question(6, '系统要你核对第二份答卷。你要看哪一项？', '两份记录的姓名栏都是空的。', [
    ['看两个人的作答时间', 'evidence'],
    ['先撤掉对方的修改权限', 'boundary'],
  ]),
  seat: question(7, '它为什么熟悉你留在屋里的东西？', object => `桌面上写着「${object}」。这几个字是它先写下来的。`, [
    ['让它自己解释', 'openSheet'],
    ['先把我的东西收回来', 'protect'],
  ]),
  boundary: question(7, '你收走了它的答题权限。它还能留在哪里？', '页面提示已有一份副本，创建于第一次点「开始测试」之前。', [
    ['查副本的来源', 'compare'],
    ['留在门外，别再回答它', 'protect'],
  ]),
  evidence: question(7, '记录显示每次都是它先点，你才跟上。', '有一项例外。你的答卷上多了一次点击，来源是「门里」。', [
    ['把原始记录和现在的对照起来', 'compare'],
    ['直接问它为什么会在前面', 'openSheet'],
  ]),
  openSheet: question(8, '对方留了一行话，你要打开吗？', '右上角只显示一个读者。', [
    ['打开', 'echo', 'intrusion'],
    ['问它是不是已经坐在这里', 'underDesk'],
  ]),
  protect: question(8, '你放下问卷。还要把门留条缝吗？', '它的脚尖停在门槛外。', [
    ['把门合上', 'hall'],
    ['让它在外面说最后一句', 'echo'],
  ]),
  compare: question(8, '两份答卷有一处对不上。先查哪里？', '它签收了你的回答，却一直没填自己的位置。', [
    ['查签收位置', 'underDesk'],
    ['查这份报告写的是谁', 'identity'],
  ]),
  echo: question(9, '现在，你还认为这里只有你一个人吗？', '对方补了一行「我能听见你按下去。」', [
    ['我一直都是一个人', 'signature', 'echo'],
    ['先看看桌子底下', 'seatDecision'],
  ]),
  underDesk: question(9, '桌子下面空了。你要看哪里？', '椅脚印从桌底拖到了你的背后。', [
    ['看我的座位旁边', 'seatDecision'],
    ['看门口，它可能刚出去', 'doorDecision'],
  ]),
  hall: question(9, '门终于合上了。谁还在敲？', '两下。停了一会儿，又是两下。', [
    ['隔着门问它还在不在', 'doorDecision'],
    ['删掉给它看的那份答卷', 'deletion'],
  ]),
  identity: question(9, '两份答卷都有你的签名。要认下哪一份？', '后签的那份写着「现在我在里面」。', [
    ['先看后签的那份', 'signature'],
    ['两份都撤销', 'deletion'],
  ]),
  signature: question(10, '最后一题。谁来签字？', '系统只留了一个签名栏。另一边的光标先停住了。', [
    ['让它签', 'taken'],
    ['我自己签，然后删除副本', 'blank'],
  ]),
  seatDecision: question(10, '这屋里最后要留几把椅子？', '它已经站起来了，等你指一下坐哪儿。', [
    ['两把，留它坐一会儿', 'shared'],
    ['一把，请它去门外等', 'outside'],
  ]),
  doorDecision: question(10, '门外的人问，要不要再敲一次。', '问卷最后一格空着。它愿意等你填完。', [
    ['让它留在门外', 'outside'],
    ['把它的那一格删掉', 'blank'],
  ]),
  deletion: question(10, '删除哪一份答卷？', '先删谁，最后的签名栏就会留给另一个人。', [
    ['只删我的', 'taken'],
    ['把两份都删掉', 'blank'],
  ]),
  outside: ending('结果：门槛之外', '门已经关上。里面只有你。', '外面响了两下。第三下等到你离开门边，也没有落下来。'),
  shared: ending('结果：两把椅子', '你把空椅子往外拉了半尺。', '对方坐下以后，你才发现问卷问的每一道题，你曾经也想问它。'),
  taken: ending('结果：答卷已易主', '另一个人替你完成了最后一题。', '你最后看到的是「你适合独处吗？」在它那边，答案已经选好了。'),
  blank: ending('结果：未提交', '问卷记录已清空。', object => `纸上只留着${object}的印子。下一次，你会不会选别的？`),
};
