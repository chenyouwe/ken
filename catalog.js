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
  { id: 'fly-in-kit', name: '飞行咖啡馆', genre: '像素飞行配送', color: '#8a1b2d' },
  { id: 'stolen-sword', name: '夺剑追影', genre: '单指剑术', color: '#527d71' },
  { id: 'dante', name: '但丁：地狱失物', genre: '立体机关解谜', color: '#963a19' },
  { id: 'lost-robot', name: '迷路机器人', genre: '导航解谜', color: '#415384' },
  { id: 'phantomicus', name: '幽灵旅馆', genre: '捉鬼探险', color: '#584279' },
  { id: 'dwarfs', name: '矮人远征', genre: '放置经营', color: '#668063' },
  { id: 'personality-quiz', name: '你适合独处吗？', genre: '互动悬疑', color: '#535158' },
];

export const gamePath = game => './games/' + game.id + '/index.html' + (game.query ?? '');
export const scenePath = game => './play.html?game=' + encodeURIComponent(game.id);
