import { useEffect, useRef, useState } from 'preact/hooks';
import { ui, getGame, closePanel, openPanel, closeAll } from './store';
import { Choice, Icon, Painting, confirmThen } from './components';
import { skillIcon } from './icons';
import { classArt } from './art';
import { bindingLabel } from './hud';
import { CLASS_LIST, CLASSES, skillDef } from '../game/content/classes';
import { DIFFICULTY } from '../game/content/monsters';
import { BASES } from '../game/content/items';
import { ATTRIBUTE_INFO } from '../game/rules/stats';
import type { ClassId, Difficulty } from '../game/types';
import type { HeroSummary } from '../game/save/store';
import { HAIRS, TUNICS, type Look } from '../game/content/looks';

const DEFAULT_LOOK: Record<ClassId, Look> = { warden: { tunic: 0, hair: 0 }, emberwright: { tunic: 1, hair: 1 }, strider: { tunic: 2, hair: 2 }, cyborg: { tunic: 5, hair: 2 } };

export interface Session {
  heroes(): HeroSummary[];
  play(id: string): void;
  create(classId: ClassId, name: string, difficulty: Difficulty, look: Look): void;
  preview(classId: ClassId, look: Look): void;
  endPreview(): void;
  remove(id: string): void;
  quitToTitle(): void;
}

export function Title({ session }: { session: Session }) {
  ui.heroes.value;
  const heroes = session.heroes();
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { first.current?.focus({ preventScroll: true }); }, []);
  const last = heroes[0];
  return (
    <div id="title">
      <div class="title-card">
        <h1>笔绘荒野</h1>
        <p class="tag">用笔与纸描绘的开放世界</p>
        <div class="title-actions">
          {last ? <button ref={first} type="button" class="primary" onClick={() => session.play(last.id)}>继续 · {last.name}，等级 {last.level} {CLASSES[last.classId].name}</button>
            : <button ref={first} type="button" class="primary" onClick={() => (ui.screen.value = 'create')}>开始冒险</button>}
          {heroes.length > 0 && <button type="button" onClick={() => (ui.screen.value = 'heroes')}>选择角色</button>}
          {heroes.length > 0 && <button type="button" onClick={() => (ui.screen.value = 'create')}>创建角色</button>}
          <button type="button" onClick={() => openPanel('settings')}>设置</button>
        </div>
        <p class="keys">{getGame().touch ? '点按移动和攻击 · 摇杆控制行走 · 拖动画面转动视角' : '点击移动和攻击 · WASD 行走 · 空格闪避 · 数字键 1–4 和右键释放技能'}</p>
      </div>
    </div>
  );
}

export function Heroes({ session }: { session: Session }) {
  ui.heroes.value;
  const heroes = session.heroes();
  return (
    <div id="title">
      <section class="title-card heroes" role="dialog" aria-label="选择角色">
        <h2>你的角色</h2>
        <ul class="hero-list">
          {heroes.map((h) => (
            <li class="hero">
              <button type="button" class="hero-play" onClick={() => session.play(h.id)}>
                <strong>{h.name}</strong><span>等级 {h.level} {CLASSES[h.classId].name} · {DIFFICULTY[h.difficulty as Difficulty]?.name ?? "普通"} · {Math.floor(h.played / 3600)} 小时 {Math.floor(h.played / 60) % 60} 分钟</span>
              </button>
              <button type="button" class="btn danger small" aria-label={`删除「${h.name}」`} onClick={() => confirmThen(`删除「${h.name}」？`, `将永久删除 ${h.level} 级角色「${h.name}」及其随身物品，储物箱内容会保留。`, "删除角色", () => session.remove(h.id), true)}>删除</button>
            </li>
          ))}
        </ul>
        <div class="pair">
          <button type="button" class="btn" onClick={() => (ui.screen.value = 'title')}>返回</button>
          <button type="button" class="btn primary" onClick={() => (ui.screen.value = 'create')}>创建角色</button>
        </div>
      </section>
    </div>
  );
}

export function Create({ session }: { session: Session }) {
  const [cls, setCls] = useState<ClassId>('warden');
  const [look, setLook] = useState<Look>(DEFAULT_LOOK.warden);
  const [name, setName] = useState('');
  const [diff, setDiff] = useState<Difficulty>('normal');
  const c = CLASSES[cls];
  useEffect(() => { session.preview(cls, look); }, [cls, look.tunic, look.hair]);
  useEffect(() => () => session.endPreview(), []);
  const pick = (k: ClassId) => { setCls(k); setLook(DEFAULT_LOOK[k]); };
  const back = () => { ui.screen.value = session.heroes().length ? 'heroes' : 'title'; };
  return (
    <div id="title" class="side">
      <section class="title-card create" role="dialog" aria-label="创建角色">
        <h2>创建角色</h2>
        <div class="classes" role="radiogroup" aria-label="职业">
          {CLASS_LIST.map((k) => (
            <button type="button" role="radio" aria-checked={k.id === cls} class={`class-card ${k.id === cls ? 'on' : ''}`} onClick={() => pick(k.id)}>
              <Painting class="class-art" deps={k.id} paint={(px) => classArt(k.id, px)} />
              <strong>{k.name}{k.startLevel ? <em class="class-level">等级 {k.startLevel}</em> : null}</strong><small>{k.tagline}</small>
              <span class="class-skills">{k.start.map((id) => { const d = skillDef(id)!; return <Icon svg={skillIcon(d.icon, d.element)} />; })}</span>
            </button>
          ))}
        </div>
        <p class="about">{c.about}</p>
        <div class="sheet">
          <div><span>主要属性</span>{ATTRIBUTE_INFO[c.primary].name}</div>
          <div><span>战斗资源</span>{c.resource.name}</div>
          <div><span>使用武器</span>{c.weapons.map((kind) => BASES.find((item) => item.kind === 'weapon' && item.type === kind)?.name ?? kind).join('、')}</div>
          {c.startLevel
            ? <div><span>初始状态</span>等级 {c.startLevel}，所有技能已升满</div>
            : <div><span>初始技能</span>{c.start.map((id) => skillDef(id)!.name).join('、')}</div>}
        </div>
        <Swatches label={cls === 'emberwright' ? "法袍" : cls === 'cyborg' ? "盔甲" : "上衣"} list={TUNICS} value={look.tunic} onPick={(i) => setLook({ ...look, tunic: i })} />
        {cls !== 'cyborg' && <Swatches label="发型" list={HAIRS} value={look.hair} onPick={(i) => setLook({ ...look, hair: i })} />}
        <label class="name-field"><span>名字</span><input type="text" maxLength={20} value={name} placeholder={c.heroName ?? c.name} onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} /></label>
        <Choice label="难度" hint={DIFFICULTY[diff].desc + ' 之后可在城镇内调整难度。'} value={diff} options={Object.entries(DIFFICULTY).filter(([k]) => k !== 'nightmare').map(([k, v]) => [k, v.name]) as [Difficulty, string][]} onChange={setDiff} />
        <div class="pair">
          <button type="button" class="btn" onClick={back}>返回</button>
          <button type="button" class="btn primary" onClick={() => session.create(cls, name, diff, look)}>开始</button>
        </div>
      </section>
    </div>
  );
}

function Swatches({ label, list, value, onPick }: { label: string; list: { name: string; rgb: [number, number, number] }[]; value: number; onPick: (i: number) => void }) {
  return (
    <div class="swatches" role="radiogroup" aria-label={label}>
      <span>{label}</span>
      {list.map((p, i) => (
        <button type="button" role="radio" aria-checked={i === value} aria-label={p.name} title={p.name} class={`swatch ${i === value ? 'on' : ''}`}
          style={{ background: `rgb(${p.rgb.join(',')})` }} onClick={() => onPick(i)} />
      ))}
    </div>
  );
}

export function PauseMenu({ session }: { session: Session }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { first.current?.focus(); }, []);
  return (
    <section class="overlay plate menu" role="dialog" aria-label="菜单">
      <h2>已暂停</h2>
      <button ref={first} type="button" class="btn primary" onClick={() => closeAll()}>返回游戏</button>
      <button type="button" class="btn" onClick={() => openPanel('skills')}>技能树</button>
      <button type="button" class="btn" onClick={() => openPanel('settings')}>设置</button>
      <button type="button" class="btn" onClick={() => openPanel('help')}>游戏玩法</button>
      <button type="button" class="btn" onClick={() => { closeAll(); getGame().bus.emit('guide:restart'); }}>重新查看新手指引</button>
      <button type="button" class="btn" onClick={() => session.quitToTitle()}>保存并返回主菜单</button>
    </section>
  );
}

export function Help() {
  const g = getGame();
  const k = bindingLabel;
  const rows: [string, string][] = g.touch ? [
    ["摇杆", "左拇指控制移动。轻推摇杆可慢走。"],
    ["点按", "点按画面可行走、攻击怪物或与居民交谈。"],
    ["大按键", "对最近的怪物施放第一个技能，也可交谈或开门。按住可持续战斗。"],
    ["圆形按键", "其他技能、药剂和闪避。"],
    ["拖动或双指缩放", "旋转、俯仰和缩放视角。"],
  ] : [
    ["鼠标左键", `点击地面移动，点击怪物用首个技能（${k('slot1')}）攻击。`],
    [`${k('slot2')}, ${k('slot3')}–${k('slot6')}`, "其他技能会朝目标或光标所在位置施放。"],
    [k('evade'), "快速翻滚，期间免受攻击。每位角色都能使用。"],
    [k('potion'), "喝一瓶药剂。传送石可以补满药剂。"],
    [k('interact'), "攻击最近的敌人、对话或开门。"],
    ['W A S D', "手动行走。"],
    [`${k('standStill')} + 点击`, "原地攻击指向的位置。"],
    ["右键拖动、Q / E、滚轮", "旋转、俯仰和缩放视角。"],
    [`${k('inventory')} · ${k('character')} · ${k('skills')}`, "物品栏、角色属性、技能树。"],
    [`${k('map')} · ${k('journal')} · Esc`, "地图、传送石、日志和菜单。"],
    [k('showLabels'), "按住即可标出地面物品，并在提示框显示词缀范围。"],
  ];
  return (
    <section class="overlay plate help" role="dialog" aria-label="游戏玩法">
      <header><h2>游戏玩法</h2><div class="head-actions"><button type="button" class="x" aria-label="关闭" onClick={() => closePanel('help')}>×</button></div></header>
      <div class="body">
        <div class="keys-list">{rows.map(([a, b]) => <><kbd>{a}</kbd><span>{b}</span></>)}</div>
        <p class="dim">每次升级获得一个技能点。基础技能积累资源，核心技能消耗资源。每项技能可先强化，再选择一种进阶。</p>
        <p class="dim">装备分为普通、魔法、稀有、传奇和独特五种品质。提示框可以对比装备。铁匠能分解闲置装备，也能给保留的装备附魔。</p>
        <p class="dim">地上的黄色斜纹表示该处即将受到攻击，可走开或闪避。离炉泽镇越远，敌人越强。墓穴和洞窟里有墨缚者和宝藏。</p>
      </div>
    </section>
  );
}
