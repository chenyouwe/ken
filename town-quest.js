import { readTown, saveTown } from './town-save.js';

const routes = ['red-clay-chase', 'ink-flight'];

export const journal = {
  start: '去中央广场接一单送往幽灵旅馆的咖啡。',
  delivery: '带上咖啡，从红土车库或山坡跑道出发。',
  hotel: '前往雾岭街的幽灵旅馆，调查停转的升降机。',
  pickup: '在旅馆门口拾起遗落的齿轮。',
  repair: '带着齿轮回中央广场，修好升降机。',
  done: '升降机开通了。现在可以从广场直达雾岭街。',
};

export function currentQuest() {
  const quest = readTown().quest;
  return Object.hasOwn(journal, quest) ? quest : 'start';
}

export function recordVisit(id) {
  const saved = readTown().visited;
  const visited = new Set(Array.isArray(saved) ? saved : []);
  const quest = currentQuest();
  let next = quest;
  if (quest === 'delivery' && routes.includes(id)) next = 'hotel';
  if (quest === 'hotel' && id === 'phantomicus') next = 'pickup';
  visited.add(id);
  saveTown({ quest: next, visited: [...visited] });
}
