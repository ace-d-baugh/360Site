import { MathUtils, PerspectiveCamera } from 'three';

const MIN_FOV = 30;
const MAX_FOV = 90;
const MAX_PITCH = MathUtils.degToRad(89);
const KEY_STEP = MathUtils.degToRad(5);

export function createControls(camera: PerspectiveCamera, el: HTMLElement, onChange: () => void) {
  const pointers = new Map<number, { x: number; y: number }>();
  let yaw = 0;
  let pitch = 0;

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
    el.classList.add('dragging');
  });

  el.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const before = pointers.size === 2 ? spread() : 0;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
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
  el.addEventListener('pointerup', release);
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
}
