import { districts, plaza, width, height } from './town-data.js';

export function paintTown(canvas) {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#cfddae';
  ctx.fillRect(0, 0, width, height);
  let seed = 1957;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  function oval(x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
    ctx.fill();
  }
  for (let i = 0; i < 110; i += 1) {
    oval(random() * width, random() * height, 40 + random() * 140, 24 + random() * 70, i % 2 ? '#d4e1b8' : '#c8d9a9');
  }
  for (const { x, y, color } of districts) {
    oval(x, y + 57, 151, 102, '#b5c59180');
    oval(x, y + 51, 147, 96, color);
  }
  for (let i = 0; i < 235; i += 1) {
    const x = 20 + random() * (width - 40);
    const y = 30 + random() * (height - 60);
    if (districts.some(district => Math.hypot(x - district.x, y - district.y - 52) < 158)) continue;
    const size = 7 + random() * 10;
    oval(x + 4, y + 6, size + 3, size * .52, '#718a5a52');
    ctx.fillStyle = '#8a7553';
    ctx.fillRect(x - 2, y - 10, 4, 16);
    oval(x, y - 7, size, size * .94, i % 3 ? '#78965e' : '#98aa65');
    oval(x - 3, y - 10, size * .58, size * .6, '#a6ba74');
  }
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const { x, places } of districts) {
    const road = new Path2D();
    const y = places[0][3] + 15;
    road.moveTo(plaza.x, plaza.y);
    road.bezierCurveTo((x + plaza.x) / 2, plaza.y, (x + plaza.x) / 2, y, x, y);
    road.moveTo(places[0][2], y);
    road.lineTo(places[1][2], y);
    ctx.lineWidth = 29;
    ctx.strokeStyle = '#b3b686';
    ctx.stroke(road);
    ctx.lineWidth = 23;
    ctx.strokeStyle = '#f2e5bd';
    ctx.stroke(road);
  }
  oval(plaza.x, plaza.y, 68, 43, '#e8d7ae');
  oval(plaza.x, plaza.y - 10, 28, 19, '#a8b397');
  oval(plaza.x, plaza.y - 12, 24, 14, '#91c2ce');
  oval(plaza.x, plaza.y - 15, 15, 6, '#b9dade');
}
