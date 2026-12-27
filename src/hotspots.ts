import {
  Box3, BufferGeometry, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  PerspectiveCamera, Raycaster, Scene, Vector2, Vector3,
} from 'three';
import { setUpContactForm } from './contact';
import { Hotspot, hotspots, renderContent } from './content';
import { createControls } from './controls';
import { glow } from './soft';

const VIEW_KEY = 'view';
const GROUPS: [string, RegExp][] = [
  ['Projects', /^project/],
  ['About', /^(about|skills|resume|cert-|awards)/],
  ['More', /^(testimonials|trusted|fineart)/],
];

export function createHotspots(scene: Scene, camera: PerspectiveCamera, canvas: HTMLCanvasElement, render: () => void) {
  const label = document.querySelector<HTMLButtonElement>('#label')!;
  const menu = document.querySelector<HTMLElement>('#links')!;
  const dialog = document.querySelector<HTMLDialogElement>('#panel')!;
  const raycaster = new Raycaster();
  const items = new Map<Mesh, { spot: Hotspot; halo: Mesh<BufferGeometry, MeshBasicMaterial>; bounds: Box3; lit: boolean }>();
  const groups = new Map<string, HTMLDetailsElement>();
  let active: Mesh | null = null;
  let mouse: { x: number; y: number } | null = null;

  const contact = setUpContactForm(dialog);
  const controls = createControls(camera, canvas, update, tap);

  for (const spot of hotspots) {
    const mesh = scene.getObjectByName(spot.id) as Mesh<BufferGeometry, MeshStandardMaterial> | undefined;
    if (!mesh) continue;
    mesh.updateWorldMatrix(true, true);
    const bounds = new Box3().setFromObject(mesh);
    items.set(mesh, { spot, halo: createHalo(mesh, bounds), bounds, lit: false });

    const button = document.createElement('button');
    button.textContent = spot.label;
    button.addEventListener('focus', () => {
      face(mesh);
      select(mesh);
    });
    button.addEventListener('blur', () => select(null));
    button.addEventListener('click', () => open(spot));
    const name = GROUPS.find(([, ids]) => ids.test(spot.id))?.[0];
    if (!name) {
      menu.append(button);
      continue;
    }
    let group = groups.get(name);
    if (!group) {
      group = menu.appendChild(document.createElement('details'));
      // Sharing a name makes the sections close each other.
      group.setAttribute('name', 'menu-section');
      group.appendChild(document.createElement('summary')).textContent = name;
      groups.set(name, group);
    }
    group.append(button);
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

  // A soft outline of light behind a wall hanging, or on the surface under an object.
  function createHalo(mesh: Mesh, bounds: Box3) {
    const size = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());
    const { onSurface, discAt } = mesh.userData;
    const hanging = !onSurface && discAt === undefined && Math.min(size.x, size.z) < 0.2;
    const halo =
      discAt !== undefined ? glow(size.x + 0.08, size.x + 0.08, true)
      : hanging ? glow(Math.max(size.x, size.z) + 0.02, size.y + 0.02)
      : glow(size.x + 0.04, size.z + 0.04);
    if (hanging) {
      const normal = new Vector3(0, 0, 1).applyQuaternion(mesh.quaternion);
      halo.position.copy(center).addScaledVector(normal, -Math.min(size.x, size.z) / 2 + 0.008);
      halo.quaternion.copy(mesh.quaternion);
    } else {
      halo.position.set(center.x, discAt ?? (onSurface ? bounds.min.y + 0.006 : -1.584), center.z);
      halo.rotation.x = discAt > 0 ? Math.PI / 2 : -Math.PI / 2;
    }
    halo.visible = false;
    scene.add(halo);
    return halo;
  }

  function highlight(mesh: Mesh, on: boolean) {
    items.get(mesh)!.lit = on;
    // Artwork brightens; plain surfaces take on the glow colour.
    mesh.traverse((part) => {
      const material = (part as Mesh).material as MeshStandardMaterial | undefined;
      if (material?.emissiveMap) material.emissive.setHex(on ? 0x999999 : 0x555555);
      else if (material?.userData.rest !== undefined) material.emissive.setHex(on ? (material.userData.lit ?? 0x2f9fd0) : material.userData.rest);
      else if (part === mesh) material!.emissive.setHex(on ? 0x0e5570 : mesh.userData.glow ?? 0);
    });
  }

  // Fades the outlines in and out, and keeps the camera moving.
  function tick(seconds: number) {
    controls.tick(seconds);
    for (const { halo, lit } of items.values()) {
      const target = lit ? 1 : 0;
      if (halo.material.opacity === target) continue;
      const next = MathUtils.damp(halo.material.opacity, target, 12, seconds);
      halo.material.opacity = Math.abs(next - target) < 0.02 ? target : next;
      halo.visible = halo.material.opacity > 0;
      render();
    }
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
    const { x, y, z } = items.get(mesh)!.bounds.getCenter(new Vector3());
    controls.glide(Math.atan2(-x, -z), Math.atan2(y, Math.hypot(x, z)));
  }

  const details = document.querySelector<HTMLDetailsElement>('#menu')!;
  details.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    details.open = false;
    canvas.focus();
  });
  canvas.addEventListener('pointerdown', () => (details.open = false));

  function open(spot: Hotspot) {
    details.open = false;
    dialog.querySelector('h2')!.textContent = spot.label;
    const body = dialog.querySelector<HTMLElement>('#panel-body')!;
    body.replaceChildren();
    renderContent(body, spot);
    contact.hidden = !spot.form;
    dialog.classList.toggle('wide', !!spot.cards);
    mouse = null;
    select(null);
    dialog.showModal();
    dialog.querySelector('.scroll')!.scrollTop = 0;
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

  addEventListener('pagehide', () => sessionStorage.setItem(VIEW_KEY, JSON.stringify(controls.get())));
  const saved = sessionStorage.getItem(VIEW_KEY);
  if (saved) {
    const view = JSON.parse(saved);
    controls.set(view.yaw, view.pitch, view.fov);
  } else {
    // A short sweep on arrival; any input takes over.
    const { fov } = camera;
    // It settles on the portrait, on the east wall.
    const portrait = -Math.PI / 2;
    controls.set(portrait + 0.6, 0.12, 88);
    controls.glide(portrait, 0.08, fov, 2.2);
  }

  return { place, tick };
}
