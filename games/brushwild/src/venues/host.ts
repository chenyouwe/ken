import './venues.css';
import type { Game } from '../game/game';
import type { Monster } from '../game/types';
import type { Plan } from '../game/state/expedition';
import { ui, toast } from '../ui/store';
import { venues } from '../world/venues.js';
import { parcels, plans } from '../world/settlement.js';
import { bubbles, postcard, preloadWorldArt } from './assets';
import { ExpeditionRide, rideButton, rides } from './vehicles';
import { Brewhouse, Waterworks, RobotSurvey, robotMaze } from './puzzles';

type Venue = typeof venues[number];
type Point = [number, number];
const edge = 2.8;
const elements = ['⟡', '✦', '❋', '◆'];
const caveSequence = [0, 2, 1];
const cavePoints: Point[] = [[-25,-23], [-19,-24], [-23,-18]];
const spiritPoints: Point[] = [[4,13],[10,15],[6,20]];
const forum = [
  { text: '旅馆登记簿里，谁的房号总是在变？', options: ['管门的乌鸦', '那位没有倒影的住客', '寄信人'], correct: 1 },
  { text: '登记簿写着出口在楼上。镜子里，箭头指向哪里？', options: ['向下', '向上', '指向门框'], correct: 0 },
  { text: '出口问你的名字。原来的名字在哪一页？', options: ['封面', '第一页', '你还没有写下它'], correct: 2 },
];

export function installVenues(game: Game): void {
  const labels = document.createElement('div');
  labels.className = 'venue-labels';
  const marker = document.createElement('span');
  marker.className = 'expedition-marker';
  labels.append(marker);
  const panel = document.createElement('section');
  panel.className = 'expedition';
  panel.hidden = true;
  panel.setAttribute('aria-label', '当前委托');
  panel.innerHTML = `<header><strong></strong><button type="button" class="expedition-close">收起</button></header>
    <p class="expedition-status" role="status"></p><div class="expedition-content"></div>`;
  document.body.append(labels, panel);
  const closeButton = panel.querySelector<HTMLButtonElement>('header button')!;
  const heading = panel.querySelector('strong')!;
  const status = panel.querySelector<HTMLElement>('p')!;
  const content = panel.querySelector<HTMLElement>('.expedition-content')!;
  const buttons = new Map<Venue, HTMLButtonElement>();
  const distance = ([x,z]:Point) => Math.hypot(game.player.x-x, game.player.z-z);
  const canEnter = () => game.started && !game.paused && !game.player.dead
    && game.world === game.overworld && !ui.open.value.length;
  let headingTo: Venue | null = null;
  let active: Venue | null = null;
  let ride: ExpeditionRide | null = null;
  let lastSafe: Point | null = null;
  let brew: Brewhouse | null = null;
  let water: Waterworks | null = null;
  let robot: RobotSurvey | null = null;
  let stage = 0;
  let enemies: Monster[] = [];
  let guard = 0;
  let guardCooldown = 0;
  let seals = 0;
  let siteArt: HTMLImageElement | null = null;

  preloadWorldArt();

  function say(text: string): void {
    if (status.textContent !== text) status.textContent = text;
  }

  function button(text: string, action: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.addEventListener('click', action);
    content.append(b);
    return b;
  }

  function exit(): void {
    const p = game.player;
    if (ride && !game.overworld.walkable(p.x,p.z) && lastSafe) {
      [p.x,p.z] = lastSafe;
      p.y = game.overworld.surface(p.x,p.z);
    }
    if (ride) {
      p.ride = undefined;
      p.lift = 0;
      p.moveTo = null;
      p.move = 0;
    }
    for (const enemy of enemies) if (!enemy.dead) enemy.gone = true;
    enemies = [];
    game.expeditionActors = [];
    game.expeditionSafePosition = null;
    active = null;
    ride = null;
    lastSafe = null;
    brew = null;
    water = null;
    robot = null;
    stage = seals = guard = guardCooldown = 0;
    panel.hidden = true;
    panel.classList.remove('on-ride');
    marker.hidden = true;
    content.replaceChildren();
    content.className = 'expedition-content';
    siteArt?.remove();
    siteArt = null;
  }

  function complete(message: string): void {
    if (!active) return;
    const id = active.id, hero = game.player.char;
    const times = (hero.expedition.completed[id] ?? 0) + 1;
    hero.expedition.completed[id] = times;
    hero.gold += times === 1 ? 16 : 6;
    game.combat.grantXp(times === 1 ? 24 : 8);
    const all = venues.every(venue => hero.expedition.completed[venue.id]);
    if (all && !hero.expedition.conclusion) {
      hero.expedition.conclusion = true;
      hero.gold += 120;
      message = '炉泽镇复兴完成。额外获得 120 闪金。';
    } else message += ' · 获得 ' + (times === 1 ? '16' : '6') + ' 闪金';
    exit();
    game.save();
    toast(message);
  }

  function open(venue: Venue): boolean {
    if (!canEnter() || distance([venue.x,venue.z]) > edge) return false;
    if (active === venue) return true;
    exit();
    active = venue;
    headingTo = null;
    game.player.moveTo = null;
    heading.textContent = venue.name;
    panel.hidden = false;
    const image = postcard(venue.id);
    if (image) {
      siteArt = document.createElement('img');
      siteArt.alt = '';
      siteArt.src = image;
      siteArt.className = 'expedition-art';
      panel.prepend(siteArt);
    }
    if (rides[venue.id]) {
      panel.classList.add('on-ride');
      ride = new ExpeditionRide(rides[venue.id]);
      lastSafe = [game.player.x,game.player.z];
      if (ride.rival) game.expeditionActors = [ride.rival];
      const [x,z] = ride.route[0];
      game.player.yaw = Math.atan2(game.player.x-x,z-game.player.z);
      say('用摇杆沿着路标前进。');
      button(rideButton(ride.kind), () => ride?.push());
      return true;
    }
    switch (venue.id) {
      case 'little-city': workshop(); break;
      case 'dwarfs': outpost(); break;
      case 'puzzling-potions': brew = new Brewhouse(); alchemy(); break;
      case 'bubbo-bubbo': water = new Waterworks(); waterworks(); break;
      case 'lost-robot': robot = new RobotSurvey(); survey(); break;
      case 'personality-quiz': interview(); break;
      case 'dante': exploration('按符号顺序启动三座石台。', '按下石台', cavePoints, caveSequence); break;
      case 'phantomicus': {
        exploration('循着蓝色标记寻找三团幽火，靠近后吸取。', '吸取幽火', spiritPoints, [0,1,2]);
        break;
      }
      case 'kuzushi': arena(false); break;
      case 'stolen-sword': arena(true); break;
    }
    return true;
  }

  function workshop(): void {
    const state = game.player.char.expedition;
    say('选择地块建造。建筑会出现在设计院西侧，花费闪金。');
    parcels.forEach((parcel,i) => {
      if (state.buildings[i]) return;
      const label = document.createElement('span');
      label.textContent = parcel.name;
      content.append(label);
      for (const [key,plan] of Object.entries(plans)) button(plan.name + ' · ' + plan.cost + ' 闪金', () => {
        const c = game.player.char;
        if (state.buildings[i]) return;
        if (c.gold < plan.cost) { say('需要 ' + plan.cost + ' 闪金。完成其他地点的委托可赚取闪金。'); return; }
        c.gold -= plan.cost;
        state.buildings[i] = key as Plan;
        game.updateWorkshop();
        complete('已建成' + plan.name);
      });
    });
    if (Object.keys(state.buildings).length === parcels.length) say('三块地都已完工。');
  }

  function outpost(): void {
    content.replaceChildren();
    const c = game.player.char, state = c.expedition;
    const elapsed = state.paidAt ? Math.min(10, Math.floor((Date.now() - state.paidAt)/15000)) : 0;
    say('已有 ' + state.workers + ' 名矿工。每人每 15 秒产出 4 闪金，可离线积累。');
    if (state.workers < 3) button('招募矿工 · 8 闪金', () => {
      if (c.gold < 8) { say('闪金不足。'); return; }
      c.gold += elapsed*state.workers*4 - 8;
      state.paidAt = Date.now();
      state.workers += 1;
      game.save();
      outpost();
    });
    button('收取矿金 · ' + elapsed*state.workers*4, () => {
      if (!elapsed || !state.workers) { say('矿工还在采矿，稍后再来。'); return; }
      c.gold += elapsed*state.workers*4;
      state.paidAt = Date.now();
      complete('已收取矿金');
    });
    if (state.workers) button('刷新矿金', outpost);
  }

  function alchemy(): void {
    const puzzle = brew!;
    content.replaceChildren();
    say('交换相邻符文，凑出三连。已炼化 ' + puzzle.brewed + ' / 6。');
    content.className = 'expedition-content expedition-grid';
    for (const [r,row] of puzzle.grid.entries()) for (const [c,value] of row.entries()) {
      const b = button(elements[value-1], () => {
        puzzle.select(r,c);
        if (puzzle.brewed >= 6) {
          const p = game.player;
          p.char.potions = Math.max(p.char.potions, p.build.derived.potionCharges);
          complete('药剂补满');
        } else alchemy();
      });
      b.dataset.color = String(value);
      b.setAttribute('aria-label', '符文 ' + (r+1) + ' 行 ' + (c+1) + ' 列 ' + elements[value-1]);
      b.setAttribute('aria-pressed', String(puzzle.selected?.row===r && puzzle.selected?.column===c));
    }
  }

  function waterworks(): void {
    const puzzle = water!;
    content.replaceChildren();
    say('发射同色泡泡，连成三个会消除。已清除 ' + puzzle.cleared + ' / 6。');
    const board = document.createElement('div');
    board.className = 'expedition-bubbles';
    for (const row of puzzle.rows) for (const token of row) {
      const cell = document.createElement('span');
      if (token && bubbles[token-1]) {
        const img = document.createElement('img');
        img.src = bubbles[token-1];
        img.alt = ['红泡泡','绿泡泡','蓝泡泡'][token-1];
        cell.append(img);
      }
      board.append(cell);
    }
    content.append(board);
    button('瞄左', () => { puzzle.aim = Math.max(-2,puzzle.aim-1); waterworks(); });
    button('瞄右', () => { puzzle.aim = Math.min(7,puzzle.aim+1); waterworks(); });
    button('发射' + ['红','绿','蓝'][puzzle.color-1] + '色 · 瞄准 ' + (puzzle.aim+1), () => {
      puzzle.shoot();
      if (puzzle.cleared >= 6) complete('水塔恢复供水');
      else waterworks();
    });
  }

  function survey(): void {
    const bot = robot!;
    content.replaceChildren();
    say(bot.blocked ? '前有障碍，先转向再走。' : '遥控机器人穿过管道，找到出口。');
    const grid = document.createElement('pre');
    grid.textContent = robotMaze.map((row,y)=>[...row].map((cell,x)=>{
      if (bot.x===x&&bot.y===y) return '↑→↓←'[bot.face];
      return cell==='#' ? '■' : cell==='X' ? '◎' : '·';
    }).join(' ')).join('\n');
    content.append(grid);
    button('左转',()=>{bot.turn(-1);survey();});
    button('右转',()=>{bot.turn(1);survey();});
    button('前进一步',()=>{if(bot.forward()) complete('找到管道出口'); else survey();});
  }

  function interview(): void {
    content.replaceChildren();
    const question = forum[stage];
    say(question.text);
    question.options.forEach((text,i)=>button(text,()=>{
      if (i !== question.correct) {
        say('登记簿抹掉了答案。再看一眼镜中的字。' + question.text);
        return;
      }
      stage += 1;
      if (stage === forum.length) complete('旅馆谜题已解开');
      else interview();
    }));
  }

  function exploration(description:string, action:string, points:Point[], order:number[]): void {
    say(description + ' · ' + stage + ' / 3');
    button(action, () => {
      if (distance(points[order[stage]]) > 4.2) { say('沿着世界里的标记走近。'); return; }
      const [x,z] = points[order[stage]];
      game.fx.spawn('burst', x, game.world.surface(x,z)+1, z, { color:[.45,.75,.98], size:1.9 });
      stage += 1;
      if (stage >= order.length) complete('委托完成');
      else say(description + ' · ' + stage + ' / 3');
    });
  }

  function arena(sword:boolean): void {
    if (!active) return;
    const { x,z } = active, p = game.player;
    const rivals = sword ? ['bristlehog'] : ['sproutling','shellsnap'];
    enemies = rivals.map((id,i)=>{
      const scale = 1 - 4/Math.hypot(x,z);
      const mx = x*scale + i*2, mz = z*scale - i;
      const m = game.spawner.spawnMonster(id,mx,mz,Math.max(1,p.char.level),{ name:sword ? '试剑对手' : '道场守卫' });
      m.duelist = true; m.ai.target = p; m.ai.provoked = true;
      return m;
    });
    if (sword) {
      say('移动到对手身边，按住剑键划一下再松手。');
      const strike = button('挥剑', () => {});
      strike.style.touchAction = 'none';
      let start: [number,number] | null = null;
      strike.addEventListener('pointerdown',event=>{
        start=[event.clientX,event.clientY];
        strike.setPointerCapture(event.pointerId);
      });
      strike.addEventListener('pointercancel',()=>{start=null;});
      strike.addEventListener('pointerup',event=>{
        const travel=start ? Math.hypot(event.clientX-start[0],event.clientY-start[1]) : 0;
        start=null;
        if(travel<18) { say('按住按钮，向任意方向划动。'); return; }
        const m=enemies.find(enemy=>!enemy.dead&&!enemy.gone);
        if(!m||Math.hypot(m.x-p.x,m.z-p.z)>4) { say('离对手太远。'); return; }
        game.fx.slash(p,2.5);
        seals += 1;
        game.combat.damage(m,Math.ceil(m.maxHp*.4),p,false,'physical');
      });
      strike.addEventListener('keydown', event=>{
        if(event.key!=='Enter'&&event.key!==' ') return;
        const m=enemies.find(enemy=>!enemy.dead&&!enemy.gone);
        if(m&&Math.hypot(m.x-p.x,m.z-p.z)<=4) {
          event.preventDefault();
          seals += 1;
          game.fx.slash(p,2.5);
          game.combat.damage(m,Math.ceil(m.maxHp*.4),p,false,'physical');
        }
      });
    } else {
      say('抓住对手出招前的一瞬，按招架反击，然后击败守卫。');
      button('招架',()=>{if(!guardCooldown){guard=.6;guardCooldown=1.6;say('正在招架。');}});
    }
  }

  game.expeditionParry = monster => {
    if (!guard || !enemies.includes(monster) || active?.id !== 'kuzushi') return false;
    guard = 0;
    seals += 1;
    game.combat.damage(monster, Math.ceil(monster.maxHp*.24), game.player, false, 'physical');
    if (!monster.dead) game.status.apply(monster,'stun',.9);
    say('破势！趁对手硬直时进攻。');
    return true;
  };

  game.expeditionMove = dt => {
    if (!ride) return false;
    if (game.overworld.walkable(game.player.x,game.player.z)) lastSafe = [game.player.x,game.player.z];
    game.expeditionSafePosition = lastSafe ? { x:lastSafe[0], z:lastSafe[1] } : null;
    return ride.move(game,dt);
  };

  function walkTo(venue: Venue): void {
    if (active || open(venue) || !canEnter()) return;
    headingTo = venue;
    const p = game.player;
    p.target = null; p.pursue = false; p.queued = null;
    p.moveTo = { x: venue.x, z: venue.z };
  }

  for (const venue of venues) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = venue.name;
    b.addEventListener('click', () => walkTo(venue));
    labels.append(b);
    buttons.set(venue,b);
  }
  closeButton.addEventListener('click',()=>{exit();game.save();});
  game.enterVenue = () => {
    const venue = venues.find(place => distance([place.x,place.z]) <= edge);
    return active ? false : !!venue && open(venue);
  };
  game.bus.on('character:loaded',exit);
  game.bus.on('player:died',exit);

  function position(element:HTMLElement,x:number,z:number,height:number): void {
    const point=game.camera.project(x,game.world.surface(x,z)+height,z);
    element.hidden=!point || point.x<.06 || point.x>.94 || point.y<.06 || point.y>.92;
    if(!point || element.hidden)return;
    const canvas=game.canvas.getBoundingClientRect();
    element.style.left=canvas.left+point.x*canvas.width+'px';
    element.style.top=canvas.top+point.y*canvas.height+'px';
  }

  game.bus.on('frame',dt=>{
    if (active && game.world !== game.overworld) exit();
    const possible=canEnter();
    labels.hidden=!possible;
    panel.hidden=!active || !possible;
    if(!possible) return;
    if (active && !ride && !enemies.length && !['dante','phantomicus'].includes(active.id) && distance([active.x,active.z]) > 8) {
      exit();
      return;
    }
    guard=Math.max(0,guard-dt);
    guardCooldown=Math.max(0,guardCooldown-dt);
    let next:Point|undefined;
    if(ride) {
      if(ride.index>=ride.route.length) { complete('路线通关'); return; }
      if(ride.time<=0) { exit();toast('时间到，可返回起点重试');return; }
      next=ride.route[ride.index];
      say('路标 '+(ride.index+1)+' / '+ride.route.length+' · 剩余 '+Math.ceil(ride.time)+' 秒'
        + (ride.needsBoost ? ' · 此处需'+rideButton(ride.kind) : ride.rival ? ' · 追上蓝车' : ''));
    } else if(active?.id==='dante') next=cavePoints[caveSequence[stage]];
    else if(active?.id==='phantomicus') next=spiritPoints[stage];
    if(enemies.length && enemies.every(enemy=>enemy.dead)) {
      if(seals) complete('试炼完成');
      else {exit();toast('请用场景动作命中一次，再完成试炼');}
      return;
    }
    if(next) {
      const dx=next[0]-game.player.x,dz=next[1]-game.player.z;
      const bearing=Math.atan2(dx,-dz)*180/Math.PI;
      const dir=['北','东北','东','东南','南','西南','西','西北'][Math.round((bearing+360)/45)%8];
      marker.textContent='◇ '+dir+' · '+Math.round(Math.hypot(dx,dz))+' 步';
      position(marker,...next,1.2);
      if (marker.hidden && ride) say(status.textContent + ' · ' + marker.textContent);
      if (marker.hidden && active?.id === 'dante') say('顺序：一、三、二。下一座石台在 ' + marker.textContent);
      if (marker.hidden && active?.id === 'phantomicus') say('幽火在 ' + marker.textContent + ' · 已收集 ' + stage + ' / 3');

    } else marker.hidden=true;
    if(!active && headingTo && distance([headingTo.x,headingTo.z])<=edge) open(headingTo);
    for(const [venue,b] of buttons) {
      if(active||distance([venue.x,venue.z])>27){b.hidden=true;continue;}
      position(b,venue.x,venue.z,2.3);
      b.classList.toggle('at-door',distance([venue.x,venue.z])<=edge);
    }
  });
}
