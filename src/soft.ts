import { AdditiveBlending, CanvasTexture, CircleGeometry, Mesh, MeshBasicMaterial, NormalBlending, PlaneGeometry } from 'three';

// A rectangle or ring with feathered edges, used for glows and contact shadows.
function feathered(width: number, height: number, margin: number, color: string, round: boolean, outlineOnly: boolean) {
  const scale = 256 / Math.max(width + margin * 2, height + margin * 2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((width + margin * 2) * scale);
  canvas.height = Math.ceil((height + margin * 2) * scale);
  const ctx = canvas.getContext('2d')!;
  // Draw the shape off canvas and keep only its blurred shadow.
  const away = 2000;
  ctx.shadowColor = color;
  ctx.shadowBlur = margin * scale;
  ctx.shadowOffsetX = away;
  ctx.fillStyle = ctx.strokeStyle = '#000';
  ctx.lineWidth = 6;
  ctx.beginPath();
  if (round) ctx.arc(canvas.width / 2 - away, canvas.height / 2, (width / 2) * scale, 0, Math.PI * 2);
  else ctx.rect(margin * scale - away, margin * scale, width * scale, height * scale);
  for (let i = 0; i < (outlineOnly ? 3 : 1); i++) outlineOnly ? ctx.stroke() : ctx.fill();
  return new CanvasTexture(canvas);
}

function soft(width: number, height: number, margin: number, color: string, opacity: number, round: boolean, glow: boolean) {
  const material = new MeshBasicMaterial({
    map: feathered(width, height, margin, color, round, glow),
    transparent: true,
    opacity,
    depthWrite: false,
    blending: glow ? AdditiveBlending : NormalBlending,
  });
  const geometry = round
    ? new CircleGeometry(width / 2 + margin, 64)
    : new PlaneGeometry(width + margin * 2, height + margin * 2);
  const mesh = new Mesh(geometry, material);
  mesh.raycast = () => {};
  return mesh;
}

export const glow = (width: number, height: number, round = false) => soft(width, height, 0.16, '#35d6ff', 0, round, true);
export const shadow = (width: number, height: number, margin = 0.16, opacity = 0.75) =>
  soft(width, height, margin, '#000', opacity, false, false);
