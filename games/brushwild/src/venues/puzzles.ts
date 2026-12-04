import {
  match3ApplyGravity, match3CloneGrid, match3CreateGrid, match3FillUp, match3GetMatches, match3SwapPieces,
  type Match3Grid, type Match3Position,
} from '../../../puzzling-potions/src/match3/Match3Utility';

const elements = [1, 2, 3, 4];
const recipe = [
  [1, 2, 1, 4, 3],
  [3, 1, 4, 2, 1],
  [2, 4, 3, 1, 2],
  [1, 3, 2, 4, 3],
  [4, 2, 1, 3, 2],
];

export class Brewhouse {
  grid = match3CloneGrid(recipe);
  selected: Match3Position | null = null;
  brewed = 0;

  select(row: number, column: number): void {
    const current = { row, column }, previous = this.selected;
    if (!previous || Math.abs(row - previous.row) + Math.abs(column - previous.column) !== 1) {
      this.selected = current;
      return;
    }
    match3SwapPieces(this.grid, current, previous);
    this.selected = null;
    const matches = match3GetMatches(this.grid, [current, previous]);
    if (!matches.length) {
      match3SwapPieces(this.grid, current, previous);
      return;
    }
    for (const { row, column } of matches.flat()) {
      if (this.grid[row][column]) this.brewed += 1;
      this.grid[row][column] = 0;
    }
    match3ApplyGravity(this.grid);
    match3FillUp(this.grid, elements);
    if (this.brewed < 6 && !this.hasMove()) this.grid = match3CloneGrid(recipe);
    else if (this.brewed >= 6) this.grid = match3CreateGrid(5, 5, elements);
  }

  private hasMove(): boolean {
    for (let row = 0; row < 5; row += 1) for (let column = 0; column < 5; column += 1) {
      const a = { row, column };
      for (const b of [{ row: row+1, column }, { row, column: column+1 }]) {
        if (b.row >= 5 || b.column >= 5) continue;
        match3SwapPieces(this.grid, a, b);
        const match = match3GetMatches(this.grid,[a,b]).length;
        match3SwapPieces(this.grid, a, b);
        if (match) return true;
      }
    }
    return false;
  }
}

export class Waterworks {
  readonly rows: Match3Grid = [[1,1,2,2,3,3],[0,0,1,2,3,0],[0,0,0,0,0,0]];
  color = 1;
  aim = 3;
  shots = 0;
  cleared = 0;

  shoot(): void {
    // A short launcher lane allows one bank shot off either wall.
    let column = this.aim;
    if (column < 0) column = -column;
    if (column > 5) column = 10 - column;
    let row = this.rows.length;
    while (row > 0 && this.rows[row - 1][column] === 0) row -= 1;
    if (row >= 3) {
      this.rows[2].fill(0);
      return;
    }
    const color = this.color;
    this.rows[row][column] = color;
    const connected = [[row,column]];
    for (let i = 0; i < connected.length; i += 1) {
      const [r,c] = connected[i];
      for (const [y,x] of [[r+1,c],[r-1,c],[r,c+1],[r,c-1]]) {
        if (this.rows[y]?.[x] === color && !connected.some(([a,b])=>a===y&&b===x)) connected.push([y,x]);
      }
    }
    if (connected.length >= 3) {
      for (const [r,c] of connected) this.rows[r][c] = 0;
      this.cleared += connected.length;
    }
    this.shots += 1;
    this.color = 1 + this.shots % 3;
  }
}

export const robotMaze = ['.....','###.#','.....','.#...','...#X'];
const directions = [[0,-1],[1,0],[0,1],[-1,0]];

export class RobotSurvey {
  x = 0;
  y = 0;
  face = 1;
  blocked = false;
  turn(dir: number): void { this.face = (this.face + dir + 4) % 4; this.blocked = false; }
  forward(): boolean {
    const [dx,dy] = directions[this.face], x = this.x + dx, y = this.y + dy;
    const cell = robotMaze[y]?.[x];
    this.blocked = !cell || cell === '#';
    if (this.blocked) return false;
    this.x = x; this.y = y;
    return cell === 'X';
  }
}
