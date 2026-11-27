export const story = {
  dorm: { scene: '大学 · 宿舍', image: 'dorm', intro: true, text: '大学的时候，我和林晓婷是室友。那时候，我们好像什么都能聊。', next: 'apartment' },
  apartment: { scene: '毕业以后 · 合租屋', image: 'apartment', intro: true, text: '毕业后，我们留在同一座城市。从大学宿舍，到一起租下的房子，我们还是室友。', next: 'leaving' },
  leaving: { scene: '三年前', image: 'leaving', intro: true, text: '三年前，晓婷说要回一趟老家。她走的时候，屋里的东西都还留着。', next: 'search' },
  search: { scene: '寻找', image: 'search', intro: true, text: '她没有回来，电话也一直打不通。我去过她的单位，问过我们认识的人。一开始我以为，找到她只是时间问题。', next: 'empty' },
  empty: { scene: '三年间', image: 'empty', intro: true, text: '后来，只要听到一点可能和她有关的消息，我都会去打听。可每一次，最后都没有找到她。就这样，过了三年。', next: 'train' },
  train: { scene: '现在 · 地铁', text: '下班的车厢很挤。我被人群推到车门边，抬头时，隔着一排晃动的扶手，看见了一个背影。', next: 'recognition' },
  recognition: { scene: '现在 · 地铁', text: '她的头发长了一些，可她侧身让人经过时，肩膀微微缩起的样子，我一眼就认出来了。……晓婷？', next: 'together' },
  together: { scene: '现在 · 地铁', text: '她身边站着另一个女生。那人凑近说了什么，晓婷听完笑着轻轻碰了一下对方的肩。两个人又低头笑起来。', next: 'observe' },
  observe: { scene: '现在 · 地铁', text: '我握紧扶手，怕一眨眼，她就会消失在人群里。', choices: [
    { label: '看晓婷的背影', next: 'back', memory: '背影' },
    { label: '留意她们的表情', next: 'laughter', memory: '表情' },
    { label: '看看下一站', next: 'companion', memory: '站名' },
  ] },
  back: { scene: '现在 · 地铁', text: '她把头发拨到耳后，微微低头听身边的人说话。这个动作，我曾经见过无数次。', next: 'doors' },
  laughter: { scene: '现在 · 地铁', text: '列车的轰鸣盖住了她们的声音。可她笑弯眼睛的样子，我已经很久没有见过了。', next: 'doors' },
  companion: { scene: '现在 · 地铁', text: '车门上方的站名亮起来。下一站就要到了。她随时可能下车。', next: 'doors' },
  doors: { scene: '现在 · 地铁', text: '地铁到站，晓婷和那个女生随着人群走上站台。车门的提示音响了。我还来得及下车。', choices: [
    { label: '跟上去', next: 'follow', memory: '跟上去' },
    { label: '让她离开', next: 'release', memory: '让她离开' },
  ] },
  follow: { scene: '现在 · 站台', text: '我赶在车门关闭前下车，隔着人群跟在她们身后。站台尽头，晓婷忽然停下脚步，像是要回头。', ending: '第一幕 · 待续' },
  release: { scene: '现在 · 车厢', text: '我留在车厢里，看着她们消失在人群中。列车启动后，我打开三年前的聊天记录。输入框还是空的。', ending: '第一幕 · 待续' },
};
