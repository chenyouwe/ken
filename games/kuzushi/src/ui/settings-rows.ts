import { clamp } from "math"

import { flashLevels, settings } from "../art/settings.ts"
import type { Settings } from "../art/settings.ts"

export interface Choice<T> {
  readonly label: string
  readonly value: T
}

/** One setting: a 0 to 1 range in steps of `STEP`, or a choice of values. */
export type Row =
  | { readonly kind: "range"; readonly label: string; readonly detail: string; read(): number; write(value: number): void }
  | { readonly kind: "choice"; readonly label: string; readonly detail: string; readonly choices: ReadonlyArray<Choice<string>>; read(): string; write(value: string): void }

const ON_OFF: ReadonlyArray<Choice<string>> = [{ label: "开", value: "on" }, { label: "关", value: "off" }]
const STEP = 0.1

const toggle = (key: "grain" | "fps") => ({
  read: () => (settings.get()[key] ? "on" : "off"),
  write: (value: string) => settings.set({ [key]: value === "on" } satisfies Partial<Settings>)
})

const fullscreen = {
  read: () => (document.fullscreenElement === null ? "off" : "on"),
  write: (value: string) => {
    const request = value === "on" ? document.documentElement.requestFullscreen?.() : document.exitFullscreen?.()
    request?.catch(() => {})
  }
}

/** The settings, saved as they change: screen shake, impact flashes, film grain, the FPS readout, fullscreen and the two volumes. */
export const ROWS: ReadonlyArray<Row> = [
  { kind: "range", label: "屏幕震动", detail: "调整重击、砸击和绝技带来的镜头震动。", read: () => settings.get().shake, write: (value) => settings.set({ shake: value }) },
  {
    kind: "choice",
    label: "命中闪光",
    detail: "重击时播放全屏闪光。减弱模式仅压暗画面边缘，也可完全关闭。",
    choices: flashLevels.map((level) => ({ label: level, value: level })),
    read: () => settings.get().flashes,
    write: (value) => settings.set({ flashes: flashLevels.find((level) => level === value) ?? "full" })
  },
  { kind: "choice", label: "胶片颗粒", detail: "在画面上叠加动态颗粒。", choices: ON_OFF, ...toggle("grain") },
  { kind: "choice", label: "显示帧率", detail: "在右下角显示每秒帧数。", choices: ON_OFF, ...toggle("fps") },
  { kind: "choice", label: "全屏", detail: "全屏显示游戏，按 Esc 退出全屏。", choices: ON_OFF, ...fullscreen },
  { kind: "range", label: "音乐", detail: "调整音乐音量。", read: () => settings.get().music, write: (value) => settings.set({ music: value }) },
  { kind: "range", label: "音效", detail: "调整战斗和菜单的音效音量。", read: () => settings.get().sfx, write: (value) => settings.set({ sfx: value }) }
]

export const percent = (value: number) => `${Math.round(value * 100)}%`

/** A range's value held within 0 to 1 and rounded to a tenth. */
export const snap = (value: number): number => Math.round(clamp(value, 0, 1) * 10) / 10

/** Steps row `index` by one: a range by `STEP` within 0 to 1, a choice to its next or previous value, wrapping. Callers repaint. */
export const change = (index: number, by: -1 | 1): void => {
  const row = ROWS[index]
  if (row === undefined) return
  if (row.kind === "range") row.write(snap(row.read() + by * STEP))
  else {
    const at = row.choices.findIndex((choice) => choice.value === row.read())
    const next = row.choices[(at + by + row.choices.length) % row.choices.length]
    if (next !== undefined) row.write(next.value)
  }
}
