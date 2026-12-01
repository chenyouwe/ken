import type { Vec3 } from '../types';

export interface Pencil { name: string; rgb: [number, number, number] }

export const TUNICS: Pencil[] = [
  { name: "朱红色", rgb: [214, 70, 52] },
  { name: "岩灰色", rgb: [84, 108, 156] },
  { name: "苔绿色", rgb: [94, 140, 78] },
  { name: "赭黄色", rgb: [196, 148, 52] },
  { name: "梅紫色", rgb: [136, 84, 120] },
  { name: "蓝绿色", rgb: [70, 150, 150] },
  { name: "炭黑色", rgb: [74, 77, 94] },
];

export const HAIRS: Pencil[] = [
  { name: "棕褐色", rgb: [122, 62, 44] },
  { name: "麦黄色", rgb: [226, 188, 130] },
  { name: "墨黑色", rgb: [54, 52, 60] },
  { name: "赤褐色", rgb: [168, 76, 46] },
  { name: "银灰色", rgb: [196, 196, 204] },
  { name: "蜜黄色", rgb: [214, 154, 70] },
];

export interface Look { tunic: number; hair: number }

export const pencilOf = (p: Pencil): Vec3 => [p.rgb[0] / 255, p.rgb[1] / 255, p.rgb[2] / 255];
