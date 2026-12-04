import { games } from './catalog.js';

export const width = 1440;
export const height = 1080;
export const plaza = { x: 720, y: 550 };
export const districts = [
  { name: '北坡机场', x: 510, y: 165, color: '#d8e2bf', places: [
    ['ink-flight', '山坡跑道', 420, 230, '✈'],
    ['fly-in-kit', '飞行邮局', 600, 230, '✉'],
  ] },
  { name: '林间工坊', x: 930, y: 165, color: '#cedfbe', places: [
    ['puzzling-potions', '炼药铺', 840, 230, '⚗'],
    ['dwarfs', '矮人矿场', 1020, 230, '⚒'],
  ] },
  { name: '石阶遗迹', x: 260, y: 365, color: '#dbd7bb', places: [
    ['dante', '地底机关', 170, 430, '◇'],
    ['lost-robot', '机器人站', 350, 430, '⚙'],
  ] },
  { name: '镇心街', x: 690, y: 345, color: '#e9d6aa', places: [
    ['little-city', '镇规划所', 600, 410, '⌂'],
    ['brushwild', '荒野小径', 780, 410, '♣'],
  ] },
  { name: '雾岭街', x: 1170, y: 365, color: '#d9d6e9', places: [
    ['phantomicus', '幽灵旅馆', 1080, 430, '☾'],
    ['personality-quiz', '深夜问卷', 1260, 430, '?'],
  ] },
  { name: '练剑谷', x: 310, y: 660, color: '#d3dfb4', places: [
    ['kuzushi', '格斗道场', 220, 725, '⚔'],
    ['stolen-sword', '单剑擂台', 400, 725, '⚑'],
  ] },
  { name: '南岸车场', x: 840, y: 660, color: '#e8cbac', places: [
    ['red-clay-chase', '红土车库', 750, 725, '▰'],
    ['night-run', '夜班车站', 930, 725, '☄'],
  ] },
  { name: '沙海边沿', x: 740, y: 872, color: '#ecdcb0', places: [
    ['worm-rider', '沙虫渡口', 650, 937, '≋'],
    ['bubbo-bubbo', '泡泡水塔', 830, 937, '◉'],
  ] },
];

export const locations = districts.flatMap(({ places }) => places.map(([id, label, x, y, icon]) => ({
  ...games.find(game => game.id === id), id, label, x, y, icon,
})));
