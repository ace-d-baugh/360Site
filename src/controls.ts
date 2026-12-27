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
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // Radians per second left over from a flick.
  let spinX = 0;
  let spinY = 0;
  let movedAt = 0;
  let targetFov = camera.fov;
  let flight: { from: number[]; delta: number[]; time: number; length: number } | null = null;

  function halt() {
    spinX = spinY = 0;
    flight = null;
    targetFov = camera.fov;
  }

  function look(dYaw: number, dPitch: number) {
    yaw += dYaw;
    pitch = MathUtils.clamp(pitch + dPitch, -MAX_PITCH, MAX_PITCH);
    camera.rotation.set(pitch, yaw, 0);
    onChange();
  }

  function setFov(fov: number) {
    camera.fov = MathUtils.clamp(fov, MIN_FOV, MAX_FOV);
    camera.updateProjectionMatrix();
    onChange();
  }

  function zoom(factor: number, smooth = false) {
    flight = null;
    targetFov = MathUtils.clamp((smooth ? targetFov : camera.fov) * factor, MIN_FOV, MAX_FOV);
    if (!smooth || still.matches) setFov(targetFov);
  }

  const spread = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    el.setPointerCapture(e.pointerId);
    halt();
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
      const dYaw = (e.clientX - prev.x) * perPixel;
      const dPitch = (e.clientY - prev.y) * perPixel;
      const seconds = Math.max(e.timeStamp - movedAt, 8) / 1000;
      spinX = MathUtils.lerp(spinX, dYaw / seconds, 0.6);
      spinY = MathUtils.lerp(spinY, dPitch / seconds, 0.6);
      movedAt = e.timeStamp;
      look(dYaw, dPitch);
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
    // Holding still before letting go means no flick.
    if (still.matches || e.timeStamp - movedAt > 80 || pointers.size > 1) spinX = spinY = 0;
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
      spinX = spinY = 0;
      zoom(Math.exp(e.deltaY * scale * 0.001), true);
    },
    { passive: false },
  );

  el.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    halt();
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
    halt();
    yaw = newYaw;
    pitch = 0;
    setFov(fov);
    targetFov = camera.fov;
    look(0, newPitch);
  }

  /** Turns smoothly, the short way round. */
  function glide(newYaw: number, newPitch: number, fov = camera.fov, length = 0.9) {
    if (still.matches) return set(newYaw, newPitch, fov);
    halt();
    const turn = MathUtils.euclideanModulo(newYaw - yaw + Math.PI, Math.PI * 2) - Math.PI;
    flight = { from: [yaw, pitch, camera.fov], delta: [turn, newPitch - pitch, fov - camera.fov], time: 0, length };
  }

  function tick(seconds: number) {
    if (flight) {
      flight.time = Math.min(flight.time + seconds, flight.length);
      const k = MathUtils.smootherstep(flight.time / flight.length, 0, 1);
      const [y, p, f] = flight.from.map((from, i) => from + flight!.delta[i] * k);
      yaw = y;
      pitch = p;
      setFov(f);
      targetFov = camera.fov;
      look(0, 0);
      if (flight.time === flight.length) flight = null;
      return;
    }
    if (!pointers.size && Math.hypot(spinX, spinY) > 0.02) {
      look(spinX * seconds, spinY * seconds);
      const drag = Math.exp(-5 * seconds);
      spinX *= drag;
      spinY *= drag;
    }
    if (Math.abs(targetFov - camera.fov) > 0.05) setFov(MathUtils.damp(camera.fov, targetFov, 14, seconds));
  }

  return { set, glide, tick, get: () => ({ yaw, pitch, fov: camera.fov }) };
}
