export const games = [
  { id: 'brushwild', name: '笔绘荒野', genre: '动作角色扮演', color: '#415f51' },
  { id: 'little-city', name: '手绘小城', genre: '沙盒建造', color: '#8f754f' },
  { id: 'red-clay-chase', name: '红土追车', genre: '驾驶追逐', color: '#955640', query: '?q=low' },
  { id: 'ink-flight', name: '纸上飞行', genre: '飞行探索', color: '#846c48' },
  { id: 'worm-rider', name: '沙虫骑士', genre: '沙漠追击', color: '#90563c' },
  { id: 'kuzushi', name: '破势', genre: '俯视动作', color: '#673936' },
  { id: 'night-run', name: '雨夜货车赛', genre: '街机竞速', color: '#384465' },
  { id: 'puzzling-potions', name: '魔药工坊', genre: '三消炼药', color: '#65518c' },
  { id: 'bubbo-bubbo', name: '泡泡星球', genre: '泡泡射击', color: '#506a8c' },
  { id: 'personality-quiz', name: '你适合独处吗？', genre: '互动悬疑', color: '#535158' },
];

export const gamePath = game => './games/' + game.id + '/index.html' + (game.query ?? '');
