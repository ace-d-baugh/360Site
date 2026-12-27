import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

export const NAVY = '#0b1330';
export const SILVER = '#c0c8d8';
export const CYAN = '#35d6ff';
export const MAGENTA = '#ff3dae';

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export function texture(w: number, h: number, draw: Draw, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!, w, h);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.repeat.set(repeatX, repeatY);
  return map;
}

// Repeatable noise, so the room looks the same on every visit.
function random(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

function line(ctx: CanvasRenderingContext2D, points: number[]) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.stroke();
}

function fan(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rays: number, from = Math.PI, to = Math.PI * 2) {
  for (let i = 0; i <= rays; i++) {
    const a = from + ((to - from) * i) / rays;
    line(ctx, [x, y, x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  for (const k of [1, 0.66, 0.33]) {
    ctx.beginPath();
    ctx.arc(x, y, r * k, from, to);
    ctx.stroke();
  }
}

// One wall bay: pinstripes, a fan at the top and a circuit trace at the foot.
export const wallPaper: Draw = (ctx, w, h) => {
  ctx.fillStyle = '#101b42';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#1b2a5e';
  ctx.lineWidth = 2;
  for (let x = 16; x < w; x += 32) line(ctx, [x, 0, x, h]);
  ctx.strokeStyle = '#8f9ab8';
  ctx.lineWidth = 3;
  line(ctx, [4, 0, 4, h]);
  line(ctx, [w - 4, 0, w - 4, h]);
  fan(ctx, w / 2, 150, 110, 8);
  ctx.strokeStyle = '#2a7fa8';
  const base = h - 40;
  line(ctx, [0, base, w * 0.25, base, w * 0.32, base - 30, w * 0.6, base - 30, w * 0.67, base, w, base]);
  line(ctx, [w * 0.45, base - 30, w * 0.45, base - 80]);
  ctx.strokeRect(w * 0.45 - 5, base - 92, 10, 10);
};

/** Draws something in each quarter of a square floor, turned about the centre. */
function quarters(ctx: CanvasRenderingContext2D, size: number, draw: () => void) {
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate((i * Math.PI) / 2);
    draw();
    ctx.restore();
  }
}

function polygon(ctx: CanvasRenderingContext2D, points: number[], color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.fill();
}

function ring(ctx: CanvasRenderingContext2D, r: number, color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
}

// The floor is 2048 px across 8 m, so 256 px to the metre.
export const floorInlay: Draw = (ctx, w) => {
  const next = random(11);
  const half = w / 2;
  ctx.fillStyle = '#080d20';
  ctx.fillRect(0, 0, w, w);
  // Marble veining
  for (let i = 0; i < 260; i++) {
    let x = next() * w;
    let y = next() * w;
    ctx.strokeStyle = `rgba(150, 170, 220, ${0.03 + next() * 0.07})`;
    ctx.lineWidth = 0.5 + next() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 8; j++) ctx.lineTo((x += (next() - 0.35) * 70), (y += (next() - 0.5) * 70));
    ctx.stroke();
  }
  quarters(ctx, w, () => {
    // Long rays from the medallion, alternately stone and silver-edged
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 12;
      const b = a + Math.PI / 24;
      polygon(ctx, [0, 0, Math.cos(a) * 850, Math.sin(a) * 850, Math.cos(b) * 850, Math.sin(b) * 850], '#14204ccc');
      ctx.strokeStyle = '#7d88a8';
      ctx.lineWidth = 3;
      line(ctx, [0, 0, Math.cos(a) * 850, Math.sin(a) * 850]);
    }
    // Stepped corner with a fan
    ctx.strokeStyle = '#aab4cc';
    for (const [inset, width] of [[30, 10], [62, 3], [96, 6]]) {
      ctx.lineWidth = width;
      const e = half - inset;
      line(ctx, [e, 0, e, e - 150, e - 50, e - 150, e - 50, e - 100, e - 100, e - 100, e - 100, e - 50, e - 150, e - 50, e - 150, e, 0, e]);
    }
    ctx.lineWidth = 4;
    fan(ctx, half - 130, half - 130, 230, 8, Math.PI, Math.PI * 1.5);
    // Chevrons along the walls
    ctx.lineWidth = 5;
    for (let x = -600; x <= 600; x += 100) line(ctx, [x - 30, half - 175, x, half - 140, x + 30, half - 175]);
  });
  ctx.save();
  ctx.translate(half, half);
  ring(ctx, 420, '#aab4cc', 12);
  ring(ctx, 448, '#6d7794', 3);
  ring(ctx, 640, '#6d7794', 4);
  ctx.restore();
};

/** The glowing traces in the floor, on black so it can light them. */
export const floorCircuit: Draw = (ctx, w) => {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, w);
  quarters(ctx, w, () => {
    for (const side of [-1, 1]) {
      ctx.strokeStyle = side > 0 ? '#1f93b8' : '#16708f';
      ctx.lineWidth = 5;
      const s = side;
      line(ctx, [462, 40 * s, 560, 40 * s, 640, 120 * s, 800, 120 * s, 840, 160 * s, 930, 160 * s]);
      line(ctx, [640, 120 * s, 640, 230 * s, 700, 290 * s, 790, 290 * s]);
      ctx.fillStyle = CYAN;
      for (const [x, y] of [[930, 160], [790, 290], [462, 40]]) ctx.fillRect(x - 9, y * s - 9, 18, 18);
    }
  });
};

export const keyboard: Draw = (ctx, w, h) => {
  ctx.fillStyle = '#0a0f24';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#4fb8d8';
  const rows = [14, 13, 12, 11];
  rows.forEach((n, row) => {
    for (let i = 0; i < n; i++) ctx.fillRect(8 + i * ((w - 16) / n), 8 + row * 31, (w - 16) / n - 6, 25);
  });
  for (const [x, width] of [[8, 60], [74, 60], [140, 232], [378, 60], [444, 60]]) ctx.fillRect(x, 132, width - 6, 27);
};

export const beam: Draw = (ctx, w, h) => {
  // Narrow at the emitter, spreading to the width of the screen.
  const fade = ctx.createLinearGradient(0, h, 0, 0);
  fade.addColorStop(0, 'rgba(53, 214, 255, 0.9)');
  fade.addColorStop(1, 'rgba(53, 214, 255, 0)');
  ctx.fillStyle = fade;
  ctx.beginPath();
  ctx.moveTo(w * 0.25, h);
  ctx.lineTo(w * 0.75, h);
  ctx.lineTo(w, 0);
  ctx.lineTo(0, 0);
  ctx.fill();
};

/** An editor window, drawn for additive blending: black is see-through. */
export const code: Draw = (ctx, w, h) => {
  ctx.fillStyle = '#05162a';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.fillStyle = '#0b3550';
  ctx.fillRect(8, 8, w - 16, 58);
  ctx.textBaseline = 'middle';
  ctx.font = '28px monospace';
  ctx.fillStyle = '#bff3ff';
  ctx.fillText('MyShiftX  /  src/ShiftBoard.tsx', 30, 38);
  const [key, name, text, plain, dim] = ['#ff6fd0', '#5fe3ff', '#ffd27a', '#d5e6ff', '#5d86a8'];
  const lines: [string, string][][] = [
    [[key, 'import '], [plain, '{ useShifts } '], [key, 'from '], [text, "'./hooks'"]],
    [],
    [[key, 'export function '], [name, 'ShiftBoard'], [plain, '({ team }) {']],
    [[key, '  const '], [plain, '{ open, claim } = '], [name, 'useShifts'], [plain, '(team)']],
    [],
    [[dim, '  // swap shifts without the group chat']],
    [[key, '  return '], [plain, 'open.'], [name, 'map'], [plain, '((shift) => (']],
    [[plain, '    <'], [name, 'ShiftCard']],
    [[plain, '      key={shift.id}']],
    [[plain, '      onClaim={() => '], [name, 'claim'], [plain, '(shift.id)}']],
    [[plain, '    />']],
    [[plain, '  ))']],
    [[plain, '}']],
  ];
  lines.forEach((parts, i) => {
    const y = 98 + i * 37;
    ctx.fillStyle = dim;
    ctx.fillText(String(i + 1).padStart(2), 28, y);
    let x = 100;
    for (const [color, part] of parts) {
      ctx.fillStyle = color;
      ctx.fillText(part, x, y);
      x += ctx.measureText(part).width;
    }
  });
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  for (let y = 0; y < h; y += 5) ctx.fillRect(0, y, w, 2);
};

export const medallion: Draw = (ctx, w) => {
  const c = w / 2;
  ctx.save();
  ctx.translate(c, c);
  const disc = (r: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const star = (points: number, outer: number, inner: number, light: string, dark: string, turn = 0) => {
    for (let i = 0; i < points; i++) {
      const a = (i * Math.PI * 2) / points + turn;
      const half = Math.PI / points;
      const tip = [Math.cos(a) * outer, Math.sin(a) * outer];
      // Two shades to each point give it a faceted look.
      polygon(ctx, [0, 0, Math.cos(a - half) * inner, Math.sin(a - half) * inner, ...tip], light);
      polygon(ctx, [0, 0, ...tip, Math.cos(a + half) * inner, Math.sin(a + half) * inner], dark);
    }
  };
  disc(c, NAVY);
  ring(ctx, c - 8, SILVER, 16);
  ring(ctx, c - 30, CYAN, 4);
  // Outer band of small fans
  for (let i = 0; i < 24; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 12);
    ctx.strokeStyle = '#8f9ab8';
    ctx.lineWidth = 3;
    fan(ctx, 0, -(c - 100), 54, 6);
    ctx.restore();
  }
  ring(ctx, c - 104, SILVER, 6);
  disc(c - 120, '#101a42');
  star(32, c - 130, c * 0.42, '#56628c', '#2c375f', Math.PI / 32);
  star(8, c - 124, c * 0.2, '#e3e9f5', '#8c96b4');
  star(8, c * 0.56, c * 0.17, '#9fdcf0', '#2f7fa8', Math.PI / 8);
  disc(c * 0.2, NAVY);
  ring(ctx, c * 0.2, SILVER, 10);
  ring(ctx, c * 0.16, CYAN, 3);
  star(16, c * 0.14, c * 0.05, '#e3e9f5', '#8c96b4');
  disc(c * 0.035, CYAN);
  ctx.restore();
};

export const ceilingCoffer: Draw = (ctx, w, h) => {
  ctx.fillStyle = '#070c20';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#6d7794';
  ctx.lineWidth = 6;
  for (const inset of [8, 44, 80]) ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
};

export const skyline: Draw = (ctx, w, h) => {
  const next = random(7);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#050a1f');
  sky.addColorStop(1, '#3a1650');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  for (const [color, top] of [['#161c45', 0.25], ['#070a1c', 0.5]] as const) {
    for (let x = 0; x < w; ) {
      const bw = 50 + next() * 90;
      const y = h * (top + next() * 0.3);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, bw, h);
      ctx.fillRect(x + bw * 0.25, y - 24, bw * 0.5, 24);
      ctx.fillRect(x + bw * 0.45, y - 56, 4, 32);
      for (let wy = y + 12; wy < h; wy += 18)
        for (let wx = x + 8; wx < x + bw - 8; wx += 14)
          if (next() > 0.78) {
            ctx.fillStyle = next() > 0.85 ? MAGENTA : next() > 0.5 ? CYAN : '#ffd98a';
            ctx.fillRect(wx, wy, 6, 8);
          }
      x += bw + next() * 12;
    }
  }
};

export function projectArt(title: string): Draw {
  return (ctx, w, h) => {
    const next = random(title.length * 97);
    ctx.fillStyle = NAVY;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3b4a80';
    ctx.lineWidth = 3;
    fan(ctx, w / 2, h, h * 0.9, 6 + Math.floor(next() * 10));
    ctx.strokeStyle = CYAN;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    label(ctx, title, w / 2, h / 2, w - 60, 56);
  };
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, size: number, color = SILVER) {
  ctx.fillStyle = color;
  ctx.font = `600 ${size}px "Josefin Sans", "Century Gothic", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y, max);
}

export function plate(text: string): Draw {
  return (ctx, w, h) => {
    ctx.fillStyle = NAVY;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.font = `${Math.round(h * 0.56)}px "Poiret One", "Century Gothic", sans-serif`;
    ctx.fillStyle = SILVER;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + h * 0.03, w - 30);
  };
}

export function diploma(title: string, field: string, school: string): Draw {
  return (ctx, w, h) => {
    ctx.fillStyle = '#e6dfc8';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = NAVY;
    ctx.lineWidth = 8;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.lineWidth = 2;
    ctx.strokeRect(26, 26, w - 52, h - 52);
    label(ctx, title, w / 2, h * 0.22, w - 80, 38, NAVY);
    label(ctx, field, w / 2, h * 0.45, w - 70, 50, NAVY);
    label(ctx, school, w / 2, h * 0.64, w - 90, 26, NAVY);
    // Seal
    ctx.fillStyle = '#8f9ab8';
    ctx.beginPath();
    for (let i = 0; i < 32; i++) {
      const a = (i * Math.PI) / 16;
      const r = h * (i % 2 ? 0.07 : 0.09);
      ctx.lineTo(w / 2 + Math.cos(a) * r, h * 0.82 + Math.sin(a) * r);
    }
    ctx.fill();
  };
}

export const portrait: Draw = (ctx, w, h) => {
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#3b4a80';
  ctx.lineWidth = 4;
  fan(ctx, w / 2, h * 0.42, w * 0.6, 24, 0, Math.PI * 2);
  ctx.fillStyle = SILVER;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.38, w * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w / 2, h, w * 0.38, h * 0.42, 0, Math.PI, Math.PI * 2);
  ctx.fill();
};

export const dossier: Draw = (ctx, w, h) => {
  ctx.fillStyle = '#d9d3c0';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = NAVY;
  ctx.font = '600 46px "Josefin Sans", "Century Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RÉSUMÉ', w / 2, 70);
  for (let y = 110; y < h - 30; y += 26) ctx.fillRect(34, y, w - 68 - ((y * 7) % 60), 6);
};
