import type { BrushOptions, Point } from "./brush.ts"

/** One stroke of a brush letter, in a 100-unit cap height with y down, before the slant. */
export interface LetterStroke {
  readonly points: ReadonlyArray<Point>
  readonly brush: Omit<BrushOptions, "seed">
}

export interface Letter {
  /** Horizontal space the letter takes, before the gap to the next. */
  readonly advance: number
  readonly strokes: ReadonlyArray<LetterStroke>
}

const stroke = (width: number, ...points: Point[]): LetterStroke =>
  ({ points, brush: { width, release: 0.28, dry: 0.24 } })

/** Chinese wordmark 破势, in brush order. */
export const TITLE_LETTERS: ReadonlyArray<Letter> = [
  {
    advance: 117,
    strokes: [
      stroke(11, [8, 17], [26, 15], [43, 12]),
      stroke(12, [26, 18], [18, 47], [6, 66]),
      stroke(10, [15, 51], [16, 88]),
      stroke(10, [17, 51], [38, 48], [37, 83]),
      stroke(10, [17, 85], [36, 82]),
      stroke(10, [57, 24], [55, 62], [43, 95]),
      stroke(10, [58, 28], [105, 21], [97, 36]),
      stroke(9, [80, 6], [76, 53]),
      stroke(10, [59, 56], [94, 49], [77, 78], [57, 97]),
      stroke(11, [66, 63], [81, 83], [106, 96]),
    ],
  },
  {
    advance: 118,
    strokes: [
      stroke(10, [4, 24], [48, 17]),
      stroke(10, [28, 7], [29, 53], [18, 49]),
      stroke(10, [2, 42], [49, 31]),
      stroke(9, [49, 24], [86, 19], [86, 36], [98, 52], [108, 52], [110, 42]),
      stroke(10, [69, 6], [64, 34], [49, 55]),
      stroke(8, [50, 34], [73, 47]),
      stroke(10, [11, 66], [91, 59], [86, 92], [75, 99], [63, 91]),
      stroke(12, [55, 54], [48, 75], [29, 90], [8, 101]),
    ],
  },
]

/** Space between letters, in letter units. */
export const LETTER_GAP = 8

/** How far the top of a letter leans right per unit of height. */
export const SLANT = 0.2
