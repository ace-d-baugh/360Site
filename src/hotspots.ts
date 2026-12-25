import {
  Box3, BufferGeometry, EdgesGeometry, LineBasicMaterial, LineSegments, Mesh, MeshLambertMaterial,
  PerspectiveCamera, Raycaster, Scene, Vector2, Vector3,
} from 'three';
import data from './hotspots.json';
import { createControls } from './controls';

interface Hotspot {
  id: string;
  label: string;
  url?: string;
  panel?: string;
}

const VIEW_KEY = 'view';
const GLOW = 0x35d6ff;

export function createHotspots(scene: Scene, camera: PerspectiveCamera, canvas: HTMLCanvasElement, render: () => void) {
  const label = document.querySelector<HTMLButtonElement>('#label')!;
  const menu = document.querySelector<HTMLElement>('#links')!;
  const dialog = document.querySelector<HTMLDialogElement>('#panel')!;
  const raycaster = new Raycaster();
  const solids = scene.children.filter((o): o is Mesh => o instanceof Mesh);
  const items = new Map<Mesh, { spot: Hotspot; glow: LineSegments<BufferGeometry> }>();
  let active: Mesh | null = null;
  let mouse: { x: number; y: number } | null = null;

  const controls = createControls(camera, canvas, update, tap);

  for (const spot of data as Hotspot[]) {
    const mesh = scene.getObjectByName(spot.id) as Mesh<BufferGeometry, MeshLambertMaterial> | undefined;
    if (!mesh) continue;
    const glow = new LineSegments(new EdgesGeometry(mesh.geometry), new LineBasicMaterial({ color: GLOW }));
    glow.scale.setScalar(1.04);
    glow.visible = false;
    mesh.add(glow);
    items.set(mesh, { spot, glow });

    const button = document.createElement('button');
    button.textContent = spot.label;
    button.addEventListener('focus', () => {
      face(mesh);
      select(mesh);
    });
    button.addEventListener('blur', () => select(null));
    button.addEventListener('click', () => open(spot));
    menu.append(button);
  }

  function pick(x: number, y: number) {
    const rect = canvas.getBoundingClientRect();
    const point = new Vector2(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2);
    raycaster.setFromCamera(point, camera);
    const hit = raycaster.intersectObjects(solids, false)[0]?.object as Mesh | undefined;
    return hit && items.has(hit) ? hit : null;
  }

  function highlight(mesh: Mesh, on: boolean) {
    items.get(mesh)!.glow.visible = on;
    (mesh.material as MeshLambertMaterial).emissive.setHex(on ? 0x0b4a66 : 0);
  }

  function select(mesh: Mesh | null) {
    if (mesh !== active) {
      if (active) highlight(active, false);
      active = mesh;
      if (active) highlight(active, true);
      canvas.classList.toggle('over', !!active);
      render();
    }
    place();
  }

  // Keep the label just above the highlighted object, inside the screen.
  function place() {
    label.hidden = !active;
    if (!active) return;
    camera.updateMatrixWorld();
    const bounds = new Box3().setFromObject(active);
    const anchor = bounds.getCenter(new Vector3());
    anchor.y = bounds.max.y;
    anchor.project(camera);
    if (anchor.z > 1) {
      label.hidden = true;
      return;
    }
    label.textContent = items.get(active)!.spot.label;
    const x = ((anchor.x + 1) / 2) * canvas.clientWidth;
    const y = ((1 - anchor.y) / 2) * canvas.clientHeight;
    const half = label.offsetWidth / 2 + 8;
    label.style.left = `${Math.min(Math.max(x, half), canvas.clientWidth - half)}px`;
    label.style.top = `${Math.min(Math.max(y, label.offsetHeight + 16), canvas.clientHeight - 8)}px`;
  }

  function update() {
    render();
    camera.updateMatrixWorld();
    if (mouse) select(pick(mouse.x, mouse.y));
    else place();
  }

  function face(mesh: Mesh) {
    const { x, y, z } = mesh.position;
    controls.set(Math.atan2(-x, -z), Math.atan2(y, Math.hypot(x, z)));
  }

  function open(spot: Hotspot) {
    if (spot.url && spot.url !== '#') {
      sessionStorage.setItem(VIEW_KEY, JSON.stringify(controls.get()));
      location.assign(spot.url);
      return;
    }
    dialog.querySelector('h2')!.textContent = spot.label;
    dialog.querySelector('p')!.textContent = spot.panel ?? 'Placeholder project. No link yet.';
    mouse = null;
    select(null);
    dialog.showModal();
  }

  function tap(x: number, y: number, pointerType: string) {
    const hit = pick(x, y);
    // Touch has no hover: the first tap highlights, the second opens.
    if (hit && (pointerType === 'mouse' || hit === active)) open(items.get(hit)!.spot);
    else select(hit);
  }

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons) return;
    label.style.pointerEvents = 'none';
    mouse = { x: e.clientX, y: e.clientY };
    select(pick(mouse.x, mouse.y));
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    mouse = null;
    label.style.pointerEvents = 'auto';
  });
  canvas.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    mouse = null;
    select(null);
  });
  label.addEventListener('click', () => active && open(items.get(active)!.spot));

  // Close on a backdrop press. The press must start there, so the tap that opened the panel cannot close it.
  let backdrop = false;
  dialog.addEventListener('pointerdown', (e) => (backdrop = e.target === dialog));
  dialog.addEventListener('click', (e) => {
    if (backdrop && e.target === dialog) dialog.close();
    backdrop = false;
  });

  const saved = sessionStorage.getItem(VIEW_KEY);
  if (saved) {
    const view = JSON.parse(saved);
    controls.set(view.yaw, view.pitch, view.fov);
  }

  return { place };
}
