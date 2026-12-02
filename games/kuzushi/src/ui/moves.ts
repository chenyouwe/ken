import type { Shape } from "./icons.ts"

export interface Move {
  readonly name: string
  readonly shape: Shape
  readonly keys: ReadonlyArray<string>
  readonly note: string
}

/** The four moves, with the boards' diamond, circle, triangle and square. */
export const MOVES: ReadonlyArray<Move> = [
  { name: "闪避", shape: "diamond", keys: ["Space", "转换"], note: "闪避期间免伤，并可穿过敌人。" },
  { name: "攻击", shape: "circle", keys: ["J", "鼠标左键"], note: "使用当前武器攻击，长按可为飞镖蓄力。" },
  { name: "招架", shape: "triangle", keys: ["K", "鼠标右键"], note: "使近战敌人眩晕，并可反弹法球。" },
  { name: "绝技", shape: "square", keys: ["Q", "L"], note: "专注值蓄满后可发动，攻击附近所有敌人。" }
]

/** How to move, aim, take a weapon, see the map and pause. */
export const BINDINGS: ReadonlyArray<readonly [name: string, keys: ReadonlyArray<string>]> = [["移动", ["WASD"]], ["瞄准", ["鼠标"]], ["拾取", ["E"]], ["地图", ["Tab", "M"]], ["暂停", ["Esc"]]]
