import { MathUtils, PerspectiveCamera } from 'three';

const MIN_FOV = 30;
const MAX_FOV = 90;
const MAX_PITCH = MathUtils.degToRad(89);
const KEY_STEP = MathUtils.degToRad(5);

const TAP_SLOP = 6;

export function createControls(
  camera: PerspectiveCamera,
  el: HTMLElement,
  onChange: () => void,
  onTap: (x: number, y: number, pointerType: string) => void,
) {
  const pointers = new Map<number, { x: number; y: number }>();
  let yaw = 0;
  let pitch = 0;
  // Where the current press began; null once it becomes a drag or a pinch.
  let press: { x: number; y: number } | null = null;

  camera.rotation.order = 'YXZ';

  function look(dYaw: number, dPitch: number) {
    yaw += dYaw;
    pitch = MathUtils.clamp(pitch + dPitch, -MAX_PITCH, MAX_PITCH);
    camera.rotation.set(pitch, yaw, 0);
    onChange();
  }

  function zoom(factor: number) {
    camera.fov = MathUtils.clamp(camera.fov * factor, MIN_FOV, MAX_FOV);
    camera.updateProjectionMatrix();
    onChange();
  }

  const spread = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    press = pointers.size === 1 ? { x: e.clientX, y: e.clientY } : null;
  });

  el.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const before = pointers.size === 2 ? spread() : 0;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < TAP_SLOP) {
      pointers.set(e.pointerId, prev);
      return;
    }
    press = null;
    el.classList.add('dragging');
    if (pointers.size === 1) {
      const perPixel = MathUtils.degToRad(camera.fov) / el.clientHeight;
      look((e.clientX - prev.x) * perPixel, (e.clientY - prev.y) * perPixel);
    } else if (pointers.size === 2) {
      const after = spread();
      if (before && after) zoom(before / after);
    }
  });

  const release = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (!pointers.size) el.classList.remove('dragging');
  };
  el.addEventListener('pointerup', (e) => {
    if (press && pointers.has(e.pointerId)) onTap(e.clientX, e.clientY, e.pointerType);
    press = null;
    release(e);
  });
  el.addEventListener('pointercancel', release);
  el.addEventListener('lostpointercapture', release);

  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const scale = e.deltaMode === 1 ? 16 : 1;
      zoom(Math.exp(e.deltaY * scale * 0.001));
    },
    { passive: false },
  );

  el.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowLeft') look(KEY_STEP, 0);
    else if (e.key === 'ArrowRight') look(-KEY_STEP, 0);
    else if (e.key === 'ArrowUp') look(0, KEY_STEP);
    else if (e.key === 'ArrowDown') look(0, -KEY_STEP);
    else if (e.key === '+' || e.key === '=') zoom(0.9);
    else if (e.key === '-') zoom(1.1);
    else return;
    e.preventDefault();
  });

  function set(newYaw: number, newPitch: number, fov = camera.fov) {
    yaw = newYaw;
    camera.fov = MathUtils.clamp(fov, MIN_FOV, MAX_FOV);
    camera.updateProjectionMatrix();
    pitch = 0;
    look(0, newPitch);
  }

  return { set, get: () => ({ yaw, pitch, fov: camera.fov }) };
}
