import type { Game } from '../game/game';
import { log, toast } from './store';
import { RARITY_COLORS } from '../settings/settings';

const SITE_WORDS: Record<string, string> = {
  town: "安全的歇脚处", market: "安全的歇脚处，有铁匠、炼金师和储物箱",
  shrine: "这里有一座传送石", camp: "火堆旁有一位工匠在做买卖", ruin: "古老的生物住在这里",
  farm: "田野静谧", dungeon: "通往地下深处的入口",
};

export function announce(g: Game): void {
  const bus = g.bus;
  bus.on('log', (d) => (d.big ? toast("悬赏已完成", "找任意守卫领取报酬。") : log(d.text)));
  bus.on('pickup', (d) => {
    if (d.item === 'gold' || d.item === 'potion') return;
    const color = d.rarity ? RARITY_COLORS[g.settings.colorVision][d.rarity] : '';
    log(`拾取了<em${color ? ` style="color:${color}"` : ''}>${d.name ?? d.item}</em>`);
  });
  bus.on('levelup', (d) => toast(`升至 ${d.level} 级`, "可在技能树分配一个技能点。", 3.6));
  bus.on('site:enter', (s) => toast(s.name, SITE_WORDS[s.kind] ?? ''));
  bus.on('attune', (d) => log(`已激活<em>${d.name}</em>。你会在此复活，也可以在传送石补充药剂。`));
  bus.on('fallen', (d) => toast("你被击败了", d.lost ? `倒下的地方遗落了 ${d.lost} 闪金。再次倒下前记得取回。` : `正在返回${g.player.char.journey.waystone.name === 'Hearthmere' ? '炉泽镇' : g.player.char.journey.waystone.name}…`, 4));
  bus.on('recovered', (d) => log(`已取回 <em>${d.n} 闪金</em>。`));
  bus.on('nightfall', () => toast("夜幕降临", "入夜后，荒野更危险，战利品也更丰厚。", 4));
  bus.on('daybreak', () => log("天亮了，荒野平静下来。"));
  bus.on('trade', (d) => { if (d.total) log(`出售获得 <em>${d.total} 闪金</em>。`); });
  bus.on('bounty:claimed', (b) => toast("已领取悬赏", `+${b.xp} 经验 · +${b.glint} 闪金`));
  bus.on('monster:died', (m) => { if (m.elite) log(`击败了<em>${m.name}</em>。`); });
  bus.on('boon', (d) => toast(d.name, `${d.desc} 效果持续数分钟。`, 3.6));
  bus.on('travel:arrive', (d) => log(`已前往<em>${d.name}</em>。`));
  bus.on('zone:enter', (d) => { if (d.zone.kind === 'dungeon') toast(d.name, "一只墨缚者在最深处等着。", 3.6); });
  bus.on('dungeon:cleared', (d) => toast("已清理地牢", d.first ? "宝藏归你了，现在可以从任意位置离开。" : "已再次清理。现在可以从任意位置离开。", 4));
  bus.on('found', (d) => {
    if (d.kind === 'cache') toast(d.name, "有人把它留在石堆下，再也没回来取。", 3.2);
    else if (d.kind === 'beacon') toast(d.name, d.shown ? `地图上标出了附近 ${d.shown} 处地点。` : "从这里看不到新的东西。", 3.6);
    else if (d.kind === 'stones') log(`发现了<em>${d.name}</em>。`);
    else log(`发现了<em>${d.name}</em>。累计发现 ${d.count} 处地点。`);
  });
  bus.on('land', (d) => {
    if (d.all) toast("漫长旅程已完成", "已踏遍所有地区，获得最后一个技能点。", 5);
    else if (d.mark) toast(`已探访 ${d.count} 个地区`, "旅途中获得一个技能点。", 4);
    else log(`抵达新地区<em>${d.name}</em>。已探访 ${d.count} / ${d.total} 个地区。`);
  });
}
