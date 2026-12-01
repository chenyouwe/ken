export const PAD_BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'LS', 'RS', 'Up', 'Down', 'Left', 'Right'] as const;
export type PadButton = typeof PAD_BUTTONS[number];

export interface ActionInfo {
  label: string;
  group: 'Movement' | 'Combat' | 'Camera' | 'Interface';
  mouse?: boolean;
}

export const ACTIONS = {
  moveUp: { label: '向前移动', group: 'Movement' },
  moveDown: { label: '向后移动', group: 'Movement' },
  moveLeft: { label: '向左移动', group: 'Movement' },
  moveRight: { label: '向右移动', group: 'Movement' },
  evade: { label: '闪避', group: 'Movement' },
  interact: { label: '攻击最近的敌人／交谈／使用', group: 'Movement' },

  slot1: { label: '快捷技能1（主技能）', group: 'Combat', mouse: true },
  slot2: { label: '快捷技能2', group: 'Combat', mouse: true },
  slot3: { label: '快捷技能3', group: 'Combat', mouse: true },
  slot4: { label: '快捷技能4', group: 'Combat', mouse: true },
  slot5: { label: '快捷技能5', group: 'Combat', mouse: true },
  slot6: { label: '快捷技能6', group: 'Combat', mouse: true },
  potion: { label: '喝药剂', group: 'Combat' },
  nextTarget: { label: '切换目标', group: 'Combat' },
  standStill: { label: '原地攻击', group: 'Combat' },

  camLeft: { label: '向左旋转视角', group: 'Camera' },
  camRight: { label: '向右旋转视角', group: 'Camera' },
  camUp: { label: '抬高视角', group: 'Camera' },
  camDown: { label: '压低视角', group: 'Camera' },
  zoomIn: { label: '放大', group: 'Camera' },
  zoomOut: { label: '缩小', group: 'Camera' },

  inventory: { label: '物品栏', group: 'Interface' },
  character: { label: '角色属性', group: 'Interface' },
  skills: { label: '技能树', group: 'Interface' },
  map: { label: '地图和传送石', group: 'Interface' },
  journal: { label: '任务日志', group: 'Interface' },
  view: { label: '视角控制', group: 'Interface' },
  showLabels: { label: '按住显示地面物品', group: 'Interface' },
  menu: { label: '菜单／关闭', group: 'Interface' },
} satisfies Record<string, ActionInfo>;

export type ActionId = keyof typeof ACTIONS;
export const ACTION_IDS = Object.keys(ACTIONS) as ActionId[];

export type KeyBindings = Record<ActionId, [string | null, string | null]>;
export type PadBindings = Record<ActionId, PadButton | null>;

export const DEFAULT_KEYS: KeyBindings = {
  moveUp: ['KeyW', 'ArrowUp'],
  moveDown: ['KeyS', 'ArrowDown'],
  moveLeft: ['KeyA', 'ArrowLeft'],
  moveRight: ['KeyD', 'ArrowRight'],
  evade: ['Space', null],
  interact: ['KeyF', null],
  slot1: ['Mouse0', null],
  slot2: ['Mouse2', null],
  slot3: ['Digit1', null],
  slot4: ['Digit2', null],
  slot5: ['Digit3', null],
  slot6: ['Digit4', null],
  potion: ['KeyR', null],
  nextTarget: ['Tab', null],
  standStill: ['ShiftLeft', null],
  camLeft: ['KeyQ', null],
  camRight: ['KeyE', null],
  camUp: [null, null],
  camDown: [null, null],
  zoomIn: ['Equal', null],
  zoomOut: ['Minus', null],
  inventory: ['KeyI', 'KeyB'],
  character: ['KeyC', null],
  skills: ['KeyK', null],
  map: ['KeyM', 'KeyT'],
  journal: ['KeyJ', null],
  view: ['KeyV', null],
  showLabels: ['AltLeft', null],
  menu: ['Escape', null],
};

export const DEFAULT_PAD: PadBindings = {
  moveUp: null, moveDown: null, moveLeft: null, moveRight: null,
  evade: 'LT',
  interact: 'A',
  slot1: null,
  slot2: 'X',
  slot3: 'Y',
  slot4: 'B',
  slot5: 'RB',
  slot6: 'RT',
  potion: 'LB',
  nextTarget: 'Right',
  standStill: null,
  camLeft: null, camRight: null, camUp: null, camDown: null,
  zoomIn: 'Up',
  zoomOut: 'Down',
  inventory: 'Back',
  character: null,
  skills: 'Left',
  map: null,
  journal: null,
  view: null,
  showLabels: 'RS',
  menu: 'Start',
};

const NAMES: Record<string, string> = {
  Mouse0: '鼠标左键', Mouse1: '鼠标中键', Mouse2: '鼠标右键',
  Space: '空格', Escape: 'Esc', Tab: 'Tab', Enter: '回车', Backquote: '`',
  ShiftLeft: 'Shift', ShiftRight: '右 Shift', ControlLeft: 'Ctrl', ControlRight: '右 Ctrl',
  AltLeft: 'Alt', AltRight: '右 Alt', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\',
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', CapsLock: '大写锁定',
};

export function keyName(code: string | null | undefined): string {
  if (!code) return '';
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return '小键盘 ' + code.slice(6);
  return code;
}

export function padName(b: PadButton | null | undefined): string {
  if (!b) return '';
  return ({ Up: '方向键 ↑', Down: '方向键 ↓', Left: '方向键 ←', Right: '方向键 →', Back: '视图键', Start: '菜单键' } as Record<string, string>)[b] ?? b;
}
