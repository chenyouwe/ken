import { useState } from 'preact/hooks';
import { getGame, closePanel, log, toast } from './store';
import { Tabs, Toggle, Slider, Choice, confirmThen } from './components';
import { settings, updateSettings } from '../settings/apply';
import { DEFAULT_KEYS, DEFAULT_PAD, ACTIONS, ACTION_IDS, keyName, padName, type ActionId, type PadButton } from '../engine/bindings';
import { RARITY_COLORS, type Settings } from '../settings/settings';
import type { SaveStore, Account } from '../game/save/store';

type Tab = 'gameplay' | 'access' | 'audio' | 'controls' | 'graphics' | 'data';
const TABS: [Tab, string][] = [['gameplay', "游戏"], ['access', "无障碍"], ['audio', "音频"], ['controls', "操作"], ['graphics', "画面"], ['data', "存档"]];

export interface SettingsProps { store?: SaveStore; account?: Account; onClose?: () => void }

export function SettingsScreen(props: SettingsProps) {
  const s = settings.value!;
  const [tab, setTab] = useState<Tab>('gameplay');
  const set = (patch: Partial<Settings>) => updateSettings(patch);
  const close = () => (props.onClose ? props.onClose() : closePanel('settings'));
  return (
    <section class="overlay plate settings" role="dialog" aria-label="设置">
      <header><h2>设置</h2><div class="head-actions"><button type="button" class="x" aria-label="关闭设置" onClick={close}>×</button></div></header>
      <div class="settings-layout">
        <Tabs tabs={TABS} value={tab} onChange={setTab} label="设置分类" />
        <div class="settings-body" role="tabpanel">
          {tab === 'gameplay' && <>
            <Toggle label="经过时自动拾取装备" hint="关闭后需点击拾取装备。闪金、药剂和材料仍会自动拾取。" value={s.autoPickup} onChange={(v) => set({ autoPickup: v })} />
            <Toggle label="持续攻击点击的怪物" hint="关闭后每次点击只攻击一次。" value={s.autoAttack} onChange={(v) => set({ autoAttack: v })} />
            <Toggle label="打开菜单时暂停游戏" hint="暂停菜单和设置都会暂停游戏。" value={s.pauseOnMenu} onChange={(v) => set({ pauseOnMenu: v })} />
            <Toggle label="出售或丢弃珍贵物品前确认" value={s.confirmValuable} onChange={(v) => set({ confirmValuable: v })} />
            <Choice label="伤害数字" value={s.damageNumbers} options={[['all', "全部"], ['crits', "仅暴击"], ['off', "关"]]} onChange={(v) => set({ damageNumbers: v })} />
            <Slider label="伤害数字大小" value={s.damageNumberScale} min={0.75} max={1.6} step={0.05} onChange={(v) => set({ damageNumberScale: v })} />
            <Choice label="怪物血条" hint="设置何时在怪物上方显示名称和血条。" value={s.enemyBars} options={[['always', "始终"], ['combat', "战斗中"], ['off', "仅精英"]]} onChange={(v) => set({ enemyBars: v })} />
            <Choice label="标出地面战利品" hint="按住 Alt（或右摇杆）显示物品标签。" value={s.lootLabels} options={[['all', "全部"], ['magic', "魔法及以上"], ['rare', "稀有及以上"], ['legendary', "仅传奇"]]} onChange={(v) => set({ lootLabels: v })} />
            <Slider label="辅助瞄准" hint="无光标时，技能转向面前怪物的幅度。" value={s.aimAssist} min={0} max={1} step={0.05} onChange={(v) => set({ aimAssist: v })} />
          </>}
          {tab === 'access' && <>
            <h3>视觉</h3>
            <Slider label="界面大小" value={s.uiScale} min={0.8} max={1.5} step={0.05} onChange={(v) => set({ uiScale: v })} />
            <Slider label="文字大小" hint="面板、提示框和消息使用的字体。" value={s.textScale} min={0.9} max={1.6} step={0.05} onChange={(v) => set({ textScale: v })} />
            <Choice label="字体" hint="此字体便于快速辨认字符。" value={s.font} options={[['hand', "手写体"], ['legible', 'Atkinson Hyperlegible']]} onChange={(v) => set({ font: v })} />
            <Toggle label="高对比度界面" hint="使用纯白面板和黑色文字。" value={s.highContrast} onChange={(v) => set({ highContrast: v })} />
            <Choice label="色觉模式" hint="调整稀有度和警示的颜色。稀有度也会以文字显示。" value={s.colorVision} options={[['none', "标准"], ['protanopia', "红色盲"], ['deuteranopia', "绿色盲"], ['tritanopia', "蓝色盲"]]} onChange={(v) => set({ colorVision: v })} />
            <div class="rarity-key">{Object.entries(RARITY_COLORS[s.colorVision]).map(([r, c]) => <span style={{ color: c }}>{r[0].toUpperCase() + r.slice(1)}</span>)}</div>
            <Choice label="地面警示颜色" value={s.dangerColor} options={[['mustard', "芥末黄"], ['magenta', "品红色"], ['white', "白色"]]} onChange={(v) => set({ dangerColor: v })} />
            <Slider label="界面透明度" value={s.hudOpacity} min={0.5} max={1} step={0.05} onChange={(v) => set({ hudOpacity: v })} />
            <h3>动效和闪光</h3>
            <Choice label="减少动效" hint="默认跟随设备设置。" value={s.reducedMotion} options={[['system', "跟随设备"], ['on', '开启'], ['off', "关"]]} onChange={(v) => set({ reducedMotion: v })} />
            <Slider label="屏幕震动" value={s.screenShake} min={0} max={1} step={0.05} onChange={(v) => set({ screenShake: v })} />
            <Toggle label="命中时暂停画面" hint="命中时短暂停顿几百分之一秒。" value={s.hitStop} onChange={(v) => set({ hitStop: v })} />
            <Toggle label="怪物受击时闪光" value={s.flashes} onChange={(v) => set({ flashes: v })} />
            <Toggle label="固定笔触" hint="默认每秒重绘六次排线，呈现手绘影片效果。开启后固定排线。" value={s.steadyLines} onChange={(v) => set({ steadyLines: v })} />
            <Toggle label="流畅角色动画" hint="角色通常以每秒十二帧绘制，呈现手绘动画效果。开启后每帧重绘。" value={s.smoothFigures} onChange={(v) => set({ smoothFigures: v })} />
            <h3>听觉</h3>
            <Toggle label="声音字幕" hint="消息记录会显示重要声音和来源方向。" value={s.captions} onChange={(v) => set({ captions: v })} />
            <Toggle label="显示画面外的攻击方向" value={s.threatIndicators} onChange={(v) => set({ threatIndicators: v })} />
            <Toggle label="单声道" value={s.monoAudio} onChange={(v) => set({ monoAudio: v })} />
            <h3>时间</h3>
            <Slider label="游戏速度" hint="降低游戏速度，包括战斗。" value={s.gameSpeed} min={0.5} max={1} step={0.05} onChange={(v) => set({ gameSpeed: v })} />
            <Slider label="延长预警" hint="怪物出招前的预警时间。" value={s.telegraphScale} min={1} max={1.8} step={0.05} onChange={(v) => set({ telegraphScale: v })} fmt={(v) => `×${v.toFixed(2)}`} />
            <Slider label="消息停留时间" value={s.toastSeconds} min={1} max={3} step={0.25} onChange={(v) => set({ toastSeconds: v })} fmt={(v) => `×${v.toFixed(2)}`} />
          </>}
          {tab === 'audio' && <>
            <Slider label="全部" value={s.volMaster} min={0} max={1} step={0.05} onChange={(v) => set({ volMaster: v })} />
            <Slider label="音乐" value={s.volMusic} min={0} max={1} step={0.05} onChange={(v) => set({ volMusic: v })} />
            <Slider label="效果" value={s.volSfx} min={0} max={1} step={0.05} onChange={(v) => set({ volSfx: v })} />
            <Slider label="环境音" hint="风声、水声、鸟鸣和蟋蟀声。" value={s.volAmbience} min={0} max={1} step={0.05} onChange={(v) => set({ volAmbience: v })} />
            <Slider label="界面音效" value={s.volUi} min={0} max={1} step={0.05} onChange={(v) => set({ volUi: v })} />
            <Toggle label="离开游戏标签页时静音" value={s.muteUnfocused} onChange={(v) => set({ muteUnfocused: v })} />
          </>}
          {tab === 'controls' && <Controls />}
          {tab === 'graphics' && <>
            {!getGame().mobileGraphics && <Choice label="画质" hint="根据设备性能自动调节画质。" value={s.quality} options={[['auto', "自动"], ['high', "高"], ['low', "轻量"]]} onChange={(v) => set({ quality: v })} />}
            {getGame().mobileGraphics ? <p>当前使用轻量 3D，帧率上限为 30。</p> : <Choice label="帧率上限" value={s.fpsCap} options={[[0, "无限制"], [60, '60'], [30, '30']]} onChange={(v) => set({ fpsCap: v })} />}
            <Toggle label="显示帧率" value={s.showFps} onChange={(v) => set({ showFps: v })} />
          </>}
          {tab === 'data' && <SaveData store={props.store} account={props.account} />}
        </div>
      </div>
    </section>
  );
}

function Controls() {
  const s = settings.value!;
  const g = getGame();
  const [wait, setWait] = useState<string | null>(null);
  const rebind = (action: ActionId, which: 0 | 1 | 'pad') => {
    setWait(`${action}:${which}`);
    g.input.captureNext((code, device) => {
      setWait(null);
      if (code === 'Escape') return;
      const keys = { ...s.keys }, pad = { ...s.pad };
      if (which === 'pad') {
        if (device !== 'pad') { log("请按下手柄按键。"); return; }
        for (const id of ACTION_IDS) if (pad[id] === code && id !== action && ACTIONS[id].group !== 'Interface') pad[id] = null;
        pad[action] = code as PadButton;
      } else {
        if (device !== 'key') { log("请按下键盘或鼠标按键。"); return; }
        if (code.startsWith('Mouse') && !('mouse' in ACTIONS[action])) { log("此操作必须绑定键盘按键。"); return; }
        for (const id of ACTION_IDS) {
          const b = keys[id];
          if (id !== action && (b[0] === code || b[1] === code)) { keys[id] = [b[0] === code ? null : b[0], b[1] === code ? null : b[1]]; toast("已移除绑定", `${keyName(code)}已解除「${ACTIONS[id].label}」绑定。`); }
        }
        const cur = keys[action];
        keys[action] = which === 0 ? [code, cur[1]] : [cur[0], code];
      }
      updateSettings({ keys, pad });
    });
  };
  const groups = ['Movement', 'Combat', 'Camera', 'Interface'] as const;
  return (
    <>
      <p class="dim">选中一个框，再按下要绑定的键盘、鼠标或手柄按键。按 Esc 取消。</p>
      {groups.map((grp) => (
        <div class="bindings">
          <h3>{{ Movement: '移动', Combat: '战斗', Camera: '视角', Interface: '界面' }[grp]}</h3>
          {ACTION_IDS.filter((id) => ACTIONS[id].group === grp).map((id) => (
            <div class="binding">
              <span>{ACTIONS[id].label}</span>
              {([0, 1] as const).map((w) => <button type="button" class={`key ${wait === `${id}:${w}` ? 'wait' : ''}`} onClick={() => rebind(id, w)} aria-label={`${ACTIONS[id].label}, ${w ? '备用' : '主要'}按键： ${keyName(s.keys[id][w]) || '无'}`}>{wait === `${id}:${w}` ? "请按键…" : keyName(s.keys[id][w]) || '—'}</button>)}
              <button type="button" class={`key pad ${wait === `${id}:pad` ? 'wait' : ''}`} onClick={() => rebind(id, 'pad')} aria-label={`${ACTIONS[id].label}，手柄: ${padName(s.pad[id]) || '无'}`}>{wait === `${id}:pad` ? "请按键…" : padName(s.pad[id]) || '—'}</button>
            </div>
          ))}
        </div>
      ))}
      <div class="row"><button type="button" class="btn" onClick={() => updateSettings({ keys: DEFAULT_KEYS, pad: DEFAULT_PAD })}>恢复默认操作</button></div>
      <h3>视角</h3>
      <Slider label="旋转速度" value={s.camSensitivity} min={0.3} max={2.5} step={0.05} onChange={(v) => updateSettings({ camSensitivity: v })} fmt={(v) => `×${v.toFixed(2)}`} />
      <Toggle label="反转旋转方向" value={s.invertCamX} onChange={(v) => updateSettings({ invertCamX: v })} />
      <Toggle label="反转俯仰方向" value={s.invertCamY} onChange={(v) => updateSettings({ invertCamY: v })} />
      <Toggle label="手柄震动" value={s.vibration} onChange={(v) => updateSettings({ vibration: v })} />
    </>
  );
}

function SaveData({ store, account }: { store?: SaveStore; account?: Account }) {
  if (!store || !account) return <p class="dim">可从主菜单管理存档。</p>;
  const download = () => {
    const blob = new Blob([store.exportAll(account)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `brushwild-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  const upload = (e: Event) => {
    const file = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!file) return;
    file.text().then((text) => {
      confirmThen("替换存档？", "这里的所有角色和储物箱都会被文件中的存档替换。", "替换", () => {
        if (store.importAll(text)) { toast("存档已载入", "正在重新加载…"); setTimeout(() => location.reload(), 900); }
        else log("此文件不是《笔绘荒野》的存档。");
      }, true);
    });
  };
  return (
    <>
      <p>角色和储物箱会保存在当前浏览器。可导出备份，或导入其他浏览器和设备。</p>
      <div class="pair">
        <button type="button" class="btn" onClick={download}>导出存档文件</button>
        <label class="btn file">从文件读取<input type="file" accept="application/json,.json" onChange={upload} /></label>
      </div>
      {store.failed && <p class="bad">浏览器无法保存，可能处于无痕模式或存储已满。请导出一份存档。</p>}
    </>
  );
}
