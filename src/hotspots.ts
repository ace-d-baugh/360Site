import {
  AdditiveBlending, Box3, BufferGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  PerspectiveCamera, PlaneGeometry, Raycaster, Scene, Vector2, Vector3,
} from 'three';
import data from './hotspots.json';
import { setUpContactForm } from './contact';
import { createControls } from './controls';

export interface Hotspot {
  id: string;
  label: string;
  url?: string;
  panel?: string;
  form?: boolean;
  links?: { text: string; href: string }[];
}

const VIEW_KEY = 'view';
const GLOW = 0x35d6ff;

export function createHotspots(scene: Scene, camera: PerspectiveCamera, canvas: HTMLCanvasElement, render: () => void) {
  const label = document.querySelector<HTMLButtonElement>('#label')!;
  const menu = document.querySelector<HTMLElement>('#links')!;
  const dialog = document.querySelector<HTMLDialogElement>('#panel')!;
  const raycaster = new Raycaster();
  const items = new Map<Mesh, { spot: Hotspot; halo: Mesh; bounds: Box3 }>();
  let active: Mesh | null = null;
  let mouse: { x: number; y: number } | null = null;

  const contact = setUpContactForm(dialog);
  const controls = createControls(camera, canvas, update, tap);

  for (const spot of data as Hotspot[]) {
    const mesh = scene.getObjectByName(spot.id) as Mesh<BufferGeometry, MeshStandardMaterial> | undefined;
    if (!mesh) continue;
    mesh.updateWorldMatrix(true, true);
    const bounds = new Box3().setFromObject(mesh);
    items.set(mesh, { spot, halo: createHalo(mesh, bounds), bounds });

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
    // The nearest surface wins; it may be a part of a hotspot.
    let hit: Object3D | null | undefined = raycaster.intersectObjects(scene.children).find((i) => i.object instanceof Mesh)?.object;
    while (hit && !items.has(hit as Mesh)) hit = hit.parent;
    return (hit as Mesh | null | undefined) ?? null;
  }

  // A pool of light behind a wall hanging, or on the floor under furniture.
  function createHalo(mesh: Mesh, bounds: Box3) {
    const size = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());
    const { onSurface } = mesh.userData;
    const hanging = !onSurface && Math.min(size.x, size.z) < 0.2;
    const spread = onSurface ? 0.14 : 0.4;
    const halo = new Mesh(
      hanging ? new PlaneGeometry(Math.max(size.x, size.z) + 0.14, size.y + 0.14) : new PlaneGeometry(size.x + spread, size.z + spread),
      new MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false }),
    );
    if (hanging) {
      // Against the wall, facing the middle of the room.
      const normal = new Vector3(0, 0, 1).applyQuaternion(mesh.quaternion);
      halo.position.copy(center).addScaledVector(normal, -Math.min(size.x, size.z) / 2 + 0.004);
      halo.quaternion.copy(mesh.quaternion);
    } else {
      halo.position.set(center.x, onSurface ? bounds.min.y + 0.004 : -1.585, center.z);
      halo.rotation.x = -Math.PI / 2;
    }
    halo.visible = false;
    halo.raycast = () => {};
    scene.add(halo);
    return halo;
  }

  function highlight(mesh: Mesh, on: boolean) {
    items.get(mesh)!.halo.visible = on;
    (mesh.material as MeshStandardMaterial).emissive.setHex(on ? 0x1a8fc0 : 0);
    // Brighten the artwork too.
    mesh.traverse((part) => {
      const material = (part as Mesh).material as MeshStandardMaterial | undefined;
      if (material?.emissiveMap) material.emissive.setHex(on ? 0xcccccc : 0x555555);
    });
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
    const { spot, bounds } = items.get(active)!;
    const anchor = bounds.getCenter(new Vector3());
    anchor.y = bounds.max.y;
    anchor.project(camera);
    if (anchor.z > 1) {
      label.hidden = true;
      return;
    }
    label.textContent = spot.label;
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

  const details = document.querySelector<HTMLDetailsElement>('#menu')!;
  details.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    details.open = false;
    canvas.focus();
  });
  canvas.addEventListener('pointerdown', () => (details.open = false));

  function anchor({ text, href }: { text: string; href: string }) {
    const a = document.createElement('a');
    a.textContent = text;
    a.href = href;
    // Web links open in a new tab, so the room stays where it was.
    if (href.startsWith('https:')) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
    return a;
  }

  function open(spot: Hotspot) {
    details.open = false;
    if (spot.url && spot.url !== '#') {
      sessionStorage.setItem(VIEW_KEY, JSON.stringify(controls.get()));
      location.assign(spot.url);
      return;
    }
    dialog.querySelector('h2')!.textContent = spot.label;
    dialog.querySelector('p')!.textContent = spot.panel ?? 'Placeholder project. No link yet.';
    dialog.querySelector('#panel-links')!.replaceChildren(...(spot.links ?? []).map(anchor));
    contact.hidden = !spot.form;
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
