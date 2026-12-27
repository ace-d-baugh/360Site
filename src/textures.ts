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

export const floorTiles: Draw = (ctx, w, h) => {
  ctx.fillStyle = '#0a0f22';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#4a5578';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, w, h);
  line(ctx, [w / 2, 24, w - 24, h / 2, w / 2, h - 24, 24, h / 2, w / 2, 24]);
};

export const medallion: Draw = (ctx, w) => {
  const c = w / 2;
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, w, w);
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    const r = i % 2 ? c * 0.62 : c * 0.86;
    ctx.fillStyle = i % 2 ? '#6d7794' : SILVER;
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.lineTo(c + Math.cos(a - 0.07) * r * 0.6, c + Math.sin(a - 0.07) * r * 0.6);
    ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
    ctx.lineTo(c + Math.cos(a + 0.07) * r * 0.6, c + Math.sin(a + 0.07) * r * 0.6);
    ctx.fill();
  }
  for (const [r, color, width] of [[0.96, SILVER, 14], [0.9, CYAN, 4], [0.3, NAVY, 40], [0.22, SILVER, 8]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(c, c, c * r, 0, Math.PI * 2);
    ctx.stroke();
  }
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
