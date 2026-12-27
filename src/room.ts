import {
  AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry,
  Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, MeshStandardMaterialParameters,
  Object3D, PlaneGeometry, PMREMGenerator, PointLight, Scene, Shape, SphereGeometry, SRGBColorSpace, Texture, TextureLoader, TorusGeometry, WebGLRenderer,
} from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as art from './textures';
import { asset, featured } from './content';
import { flame, rain } from './effects';
import { shadow } from './soft';

// Metres. The camera is at the origin, at eye height.
export const ROOM = { width: 8, height: 3.6, depth: 8, eye: 1.6 };

const FLOOR = -ROOM.eye;
const CEILING = FLOOR + ROOM.height;
const HALF = ROOM.width / 2;

const standard = (params: MeshStandardMaterialParameters) => new MeshStandardMaterial(params);
const silver = standard({ color: 0xc0c8d8, metalness: 0.9, roughness: 0.48 });
const lacquer = standard({ color: 0x0d1538, metalness: 0.4, roughness: 0.25 });
const black = standard({ color: 0x06070d, metalness: 0.6, roughness: 0.3 });
/** Per-frame updates, in seconds. */
export const animations: ((time: number) => void)[] = [];

// Brighter than white, so that only the neon, the fire and the lights bloom.
const neon = (color: string) => {
  const material = new MeshBasicMaterial({ color });
  material.color.multiplyScalar(2.2);
  return material;
};
const cyan = neon(art.CYAN);
const magenta = neon(art.MAGENTA);

function mesh(parent: Object3D, geometry: BufferGeometry, material: MeshStandardMaterial | MeshBasicMaterial, x = 0, y = 0, z = 0) {
  const m = new Mesh(geometry, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

const box = (p: Object3D, w: number, h: number, d: number, m: MeshStandardMaterial | MeshBasicMaterial, x = 0, y = 0, z = 0) =>
  mesh(p, new BoxGeometry(w, h, d), m, x, y, z);

const rod = (p: Object3D, top: number, bottom: number, h: number, m: MeshStandardMaterial | MeshBasicMaterial, x = 0, y = 0, z = 0) =>
  mesh(p, new CylinderGeometry(top, bottom, h, 24), m, x, y, z);

const picture = (p: Object3D, w: number, h: number, draw: Parameters<typeof art.texture>[2], x = 0, y = 0, z = 0) => {
  const map = art.texture(512, Math.round((512 * h) / w), draw);
  // Slightly self-lit so the artwork stays readable at night.
  return mesh(p, new PlaneGeometry(w, h), standard({ map, emissiveMap: map, emissive: 0x555555, roughness: 0.8 }), x, y, z);
};

/** A group on a wall. Local x runs along the wall, y is world height, +z points into the room. */
function wall(scene: Scene, side: 'north' | 'east' | 'south' | 'west') {
  const group = new Group();
  const turn = { north: 0, east: -1, south: 2, west: 1 }[side] * (Math.PI / 2);
  group.rotation.y = turn;
  group.position.set(-Math.sin(turn) * HALF, 0, -Math.cos(turn) * HALF);
  scene.add(group);
  return group;
}

// Hotspots are top-level meshes named after their entry in hotspots.json; their materials are not shared.
function hotspot(scene: Scene, id: string, on: Group, w: number, h: number, d: number, x: number, y: number, z = d / 2, material = silver) {
  const body = box(on, w, h, d, material.clone(), x, y, z);
  body.name = id;
  on.updateMatrixWorld();
  scene.attach(body);
  return body;
}

/** A second render of the room is too costly for most phones. */
const mirrorFloor = () => matchMedia('(pointer: fine)').matches;

// A mirror just under a slightly see-through floor gives a polished sheen.
function reflect(scene: Scene, floor: MeshStandardMaterial) {
  const mirror = new Reflector(new PlaneGeometry(ROOM.width, ROOM.depth), { textureWidth: 1024, textureHeight: 1024, color: 0x8890a8 });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = FLOOR - 0.003;
  mirror.raycast = () => {};
  scene.add(mirror);
  floor.transparent = true;
  floor.opacity = 0.84;
}

// Soft darkening where things meet the floor or wall, which anchors them.
function shadows(scene: Scene) {
  for (const [w, d, x, z] of [
    [2.1, 1, 0, 2.6], [0.7, 0.6, 0, 3.25], [0.55, 1.95, -3.78, 2], [0.7, 0.95, -3.55, 0], [0.9, 2.5, 3.6, 0],
    [0.45, 0.45, 3.78, 3.78], [0.45, 0.45, -3.78, 3.78], [0.45, 0.45, 3.78, -3.78], [0.45, 0.45, -3.78, -3.78],
  ]) {
    const s = shadow(w, d, 0.25);
    s.rotation.x = -Math.PI / 2;
    s.position.set(x, FLOOR + 0.012, z);
    scene.add(s);
  }
}

/** Art Deco trim: a second rail, stepped corners, a fan crest and a stepped drop. */
function ornament(frame: Object3D, w: number, h: number) {
  const x = w / 2 + 0.032;
  const y = h / 2 + 0.032;
  for (const side of [-1, 1]) {
    box(frame, w - 0.08, 0.012, 0.02, silver, 0, side * y, 0);
    box(frame, 0.012, h - 0.08, 0.02, silver, side * x, 0, 0);
    // Fluted blocks halfway up each side
    for (const [dy, len] of [[-0.03, 0.035], [0, 0.055], [0.03, 0.035]]) box(frame, len, 0.014, 0.03, silver, side * x, dy, 0.012);
    for (const up of [-1, 1]) {
      const cx = side * (w / 2);
      const cy = up * (h / 2);
      box(frame, 0.12, 0.05, 0.035, silver, cx - side * 0.01, cy + up * 0.008, 0.012);
      box(frame, 0.05, 0.12, 0.035, silver, cx + side * 0.008, cy - up * 0.01, 0.012);
      box(frame, 0.07, 0.07, 0.05, lacquer, cx, cy, 0.012);
      const gem = box(frame, 0.032, 0.032, 0.022, silver, cx, cy, 0.042);
      gem.rotation.z = Math.PI / 4;
    }
  }
  const base = y + 0.004;
  for (let i = 0; i <= 8; i++) {
    const a = (i * Math.PI) / 8;
    const len = i % 2 ? 0.075 : 0.11;
    const ray = box(frame, len, 0.011, 0.014, silver, 0, base, 0.008);
    ray.geometry.translate(len / 2, 0, 0);
    // Flatten the fan so it fits between rows.
    const sin = Math.sin(a) * 0.62;
    ray.rotation.z = Math.atan2(sin, Math.cos(a));
    ray.scale.x = Math.hypot(Math.cos(a), sin);
  }
  const hub = mesh(frame, new CircleGeometry(0.022, 16, 0, Math.PI), cyan, 0, base, 0.022);
  hub.raycast = () => {};
  for (const [i, len] of [0.26, 0.17, 0.08].entries()) box(frame, len, 0.011, 0.022, silver, 0, -base - 0.004 - i * 0.012, 0);
}

/** A drop shadow on the wall behind a hanging. */
function hang(on: Group, w: number, h: number, x: number, y: number) {
  const s = shadow(w, h, 0.12, 0.7);
  s.position.set(x + 0.03, y - 0.06, 0.006);
  on.add(s);
}

function shell(scene: Scene) {
  const side = () =>
    standard({ map: art.texture(256, 1024, art.wallPaper, 8, 1), side: BackSide, roughness: 0.7 });
  const floor = standard({
    map: art.texture(2048, 2048, art.floorInlay),
    emissiveMap: art.texture(2048, 2048, art.floorCircuit),
    emissive: 0x999999,
    side: BackSide,
    roughness: 0.4,
    metalness: 0.3,
  });
  if (mirrorFloor()) reflect(scene, floor);
  const ceiling = standard({ map: art.texture(512, 512, art.ceilingCoffer, 4, 4), side: BackSide });
  // Face order: +x, -x, ceiling, floor, +z, -z
  const room = new Mesh(new BoxGeometry(ROOM.width, ROOM.height, ROOM.depth), [side(), side(), ceiling, floor, side(), side()]);
  room.position.y = FLOOR + ROOM.height / 2;
  scene.add(room);

  for (const name of ['north', 'east', 'south', 'west'] as const) {
    const g = wall(scene, name);
    // Skirting and stepped cornice
    box(g, ROOM.width, 0.16, 0.05, lacquer, 0, FLOOR + 0.08, 0.025);
    box(g, ROOM.width, 0.02, 0.06, silver, 0, FLOOR + 0.17, 0.03);
    for (let i = 0; i < 3; i++) box(g, ROOM.width, 0.05, 0.14 - i * 0.04, i === 1 ? lacquer : silver, 0, CEILING - 0.025 - i * 0.07, (0.14 - i * 0.04) / 2);
    box(g, ROOM.width, 0.012, 0.012, cyan, 0, CEILING - 0.24, 0.012);
  }

  // Corner pillars (tools/architecture.py)
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const column = new Group();
      column.position.set(x * (HALF - 0.23), 0, z * (HALF - 0.23));
      scene.add(column);
      model(column, 'pillar', FLOOR, 0);
    }
}

function portfolio(scene: Scene) {
  const g = wall(scene, 'north');
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++) {
      const n = row * 3 + col + 1;
      const y = 1.04 - row * 0.97;
      hang(g, 1.24, 0.79, (col - 1) * 1.6, y);
      const frame = hotspot(scene, `project-0${n}`, g, 1.24, 0.79, 0.05, (col - 1) * 1.6, y);
      box(frame, 1.16, 0.71, 0.012, black, 0, 0, 0.028);
      const shot = picture(frame, 1.1, 0.65, art.projectArt(featured[n - 1].title), 0, 0, 0.04);
      if (featured[n - 1].image) screenshot(shot.material as MeshStandardMaterial, asset(featured[n - 1].image), 1.1 / 0.65);
      ornament(frame, 1.24, 0.79);
    }

  // Plate under the cornice that lists every project
  const plate = hotspot(scene, 'projects', g, 1, 0.2, 0.04, 0, 1.67);
  picture(plate, 0.94, 0.15, art.plate('VIEW ALL PROJECTS'), 0, 0, 0.025);
}

/** Swaps in a screenshot once it loads, cropped from the top to fill the frame. */
function screenshot(material: MeshStandardMaterial, url: string, aspect: number) {
  new TextureLoader().load(url, (map) => {
    const image = map.image as HTMLImageElement;
    const own = image.width / image.height;
    if (own > aspect) {
      map.repeat.set(aspect / own, 1);
      map.offset.set((1 - aspect / own) / 2, 0);
    } else {
      map.repeat.set(1, own / aspect);
      map.offset.set(0, 1 - own / aspect);
    }
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    material.map = material.emissiveMap = map;
    material.needsUpdate = true;
  });
}

/** Three framed diplomas to the right of the fireplace: one wide above two small. */
function diplomas(scene: Scene, g: Group) {
  const frames = [
    ['cert-degree', 'Bachelor of Science', 'Web Development', 'Bellevue University · 2023', 1.3, 0.76, 2.3, 0.66],
    ['cert-mobile', 'Certificate', 'Mobile App Development', 'Wilmington University · 2020', 0.62, 0.48, 1.93, -0.1],
    ['cert-marketing', 'Certificate', 'Digital Marketing', 'Wilmington University · 2020', 0.62, 0.48, 2.67, -0.1],
  ] as const;
  for (const [id, title, field, school, w, h, x, y] of frames) {
    hang(g, w, h, x, y);
    const frame = hotspot(scene, id, g, w, h, 0.04, x, y);
    box(frame, w - 0.05, h - 0.05, 0.01, black, 0, 0, 0.022);
    picture(frame, w - 0.11, h - 0.11, art.diploma(title, field, school), 0, 0, 0.032);
    ornament(frame, w, h);
  }
}

/** A star trophy on the mantle. */
function trophy(scene: Scene, g: Group) {
  const top = FLOOR + 1.36;
  const base = hotspot(scene, 'awards', g, 0.24, 0.05, 0.14, 0.85, top + 0.025, 0.25);
  base.userData.onSurface = true;
  box(base, 0.16, 0.04, 0.1, black, 0, 0.045);
  box(base, 0.05, 0.06, 0.05, silver, 0, 0.09);
  const outline = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.07 : 0.17;
    if (i) outline.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else outline.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const star = new ExtrudeGeometry(outline, { depth: 0.03, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 2 });
  star.translate(0, 0, -0.015);
  mesh(base, star, silver, 0, 0.26);
  // Neon core and sunburst behind it
  mesh(base, new SphereGeometry(0.025, 16, 12), cyan, 0, 0.26, 0.03);
  for (let i = 0; i < 5; i++) {
    const ray = box(base, 0.008, 0.19, 0.008, cyan, 0, 0.26, -0.03);
    ray.geometry.translate(0, 0.095, 0);
    ray.rotation.z = Math.PI + (i * Math.PI * 2) / 5;
  }
}

function fireplace(scene: Scene) {
  const g = wall(scene, 'east');
  model(g, 'fireplace', FLOOR, 0);
  const fire = flame(1.05, 0.8);
  fire.position.set(0, FLOOR + 0.6, 0.27);
  const back = flame(0.9, 0.65);
  back.position.set(0.05, FLOOR + 0.52, 0.12);
  g.add(fire, back);
  const glow = new PointLight(0x2f8fff, 5, 8);
  glow.position.set(0, FLOOR + 0.6, 0.7);
  g.add(glow);
  animations.push((time) => {
    fire.material.uniforms.time.value = time;
    back.material.uniforms.time.value = time + 7;
    glow.intensity = 5 + Math.sin(time * 9) * 0.5 + Math.sin(time * 23) * 0.35;
  });

  diplomas(scene, g);
  trophy(scene, g);

  hang(g, 0.95, 1.2, 0, 0.65);
  const frame = hotspot(scene, 'about', g, 0.95, 1.2, 0.06, 0, 0.65);
  const likeness = picture(frame, 0.82, 1.07, art.portrait, 0, 0, 0.035);
  screenshot(likeness.material as MeshStandardMaterial, asset('images/portrait.jpg'), 0.82 / 1.07);
  ornament(frame, 0.95, 1.2);
}

function phone(scene: Scene, desk: Group, x: number, y: number, z: number) {
  const g = rod(desk, 0.07, 0.1, 0.05, black.clone(), x, y + 0.025, z);
  g.name = 'contact';
  g.userData.onSurface = true;
  desk.updateMatrixWorld(true);
  // Parts are placed from the foot of the phone.
  const parts = new Group();
  parts.position.y = -0.025;
  g.add(parts);
  // Unseen, larger target: the phone is small on a touch screen.
  const target = box(parts, 0.32, 0.46, 0.26, black.clone(), -0.01, 0.22);
  (target.material as MeshStandardMaterial).visible = false;
  rod(parts, 0.022, 0.028, 0.26, black, 0, 0.18);
  rod(parts, 0.032, 0.032, 0.02, silver, 0, 0.3);
  const mouth = rod(parts, 0.055, 0.02, 0.08, black, 0, 0.33, -0.04);
  mouth.rotation.x = -Math.PI / 2;
  mesh(parts, new TorusGeometry(0.055, 0.007, 8, 24), silver, 0, 0.33, -0.082);
  box(parts, 0.09, 0.012, 0.012, silver, -0.05, 0.24);
  rod(parts, 0.022, 0.022, 0.13, black, -0.1, 0.19);
  rod(parts, 0.022, 0.045, 0.04, black, -0.1, 0.11);
  const dial = mesh(parts, new TorusGeometry(0.035, 0.01, 8, 24), silver, 0, 0.055, -0.078);
  dial.rotation.x = -Math.PI / 2;
  scene.attach(g);
}

/** A wireless keyboard and mouse, with a hologram of the code in place of a monitor. */
function workstation(desk: Group, top: number) {
  const surface = top + 0.03;
  const shell = standard({ color: 0x8c96ae, roughness: 0.4, metalness: 0.8 });
  box(desk, 0.46, 0.018, 0.16, shell, -0.05, surface + 0.009, 1.22);
  const keys = new Mesh(new PlaneGeometry(0.44, 0.145), new MeshBasicMaterial({ map: art.texture(512, 168, art.keyboard) }));
  keys.rotation.set(-Math.PI / 2, 0, Math.PI);
  keys.position.set(-0.05, surface + 0.019, 1.22);
  desk.add(keys);
  const mouse = mesh(desk, new SphereGeometry(0.038, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), shell, 0.3, surface, 1.23);
  mouse.scale.set(0.85, 0.75, 1.4);
  box(desk, 0.004, 0.004, 0.03, new MeshBasicMaterial({ color: art.CYAN }), 0.3, surface + 0.028, 1.2);

  // Emitter bar and the beam that rises from it
  box(desk, 0.4, 0.016, 0.035, shell, 0, surface + 0.008, 1.42);
  box(desk, 0.36, 0.004, 0.012, new MeshBasicMaterial({ color: art.CYAN }), 0, surface + 0.018, 1.42);
  const projection = (map: Texture, opacity: number) =>
    new MeshBasicMaterial({ map, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
  const screen = new Mesh(new PlaneGeometry(0.92, 0.54), projection(art.texture(1024, 600, art.code), 0.95));
  screen.position.set(0, surface + 0.37, 1.42);
  // Dims what is behind the text, so the chair does not show through too strongly.
  const backing = new Mesh(screen.geometry, new MeshBasicMaterial({ color: 0x020a18, transparent: true, opacity: 0.7, depthWrite: false, side: DoubleSide }));
  backing.position.z = -0.002;
  screen.add(backing);
  backing.renderOrder = -1;
  const fanOut = new Mesh(new PlaneGeometry(0.92, 0.08), projection(art.texture(64, 64, art.beam), 0.5));
  fanOut.position.set(0, surface + 0.06, 1.42);
  desk.add(screen, fanOut);
  animations.push((time) => {
    screen.position.y = surface + 0.37 + Math.sin(time * 0.9) * 0.008;
    screen.material.opacity = 0.92 + Math.sin(time * 13) * 0.025 + Math.sin(time * 2.1) * 0.035;
  });
}

function study(scene: Scene) {
  const g = wall(scene, 'south');
  (picture(g, 4, 2.1, art.skyline, 0, 0.35, 0.02).material as MeshStandardMaterial).emissive.setHex(0xaaaaaa);
  const glass = rain(4, 2.1);
  glass.position.set(0, 0.35, 0.03);
  g.add(glass);
  animations.push((time) => (glass.material.uniforms.time.value = time));
  // City light spilling in
  for (const [color, x] of [[0xff3dae, -1.3], [0x35d6ff, 1.3]]) {
    const spill = new PointLight(color, 1.2, 4);
    spill.position.set(x, 0.3, 0.5);
    g.add(spill);
  }
  for (const x of [-2.03, -0.68, 0.68, 2.03]) box(g, 0.06, 2.2, 0.08, silver, x, 0.35, 0.05);
  for (const y of [-0.73, 1.43]) box(g, 4.14, 0.07, 0.1, silver, 0, y, 0.05);
  for (const [w, y] of [[3, 1.5], [1.9, 1.57], [0.9, 1.64]]) box(g, w, 0.07, 0.08, lacquer, 0, y, 0.04);

  // Desk facing the middle of the room, local z being the distance from the south wall
  const top = FLOOR + 0.78;
  model(g, 'desk', FLOOR, 1.4);
  phone(scene, g, -0.72, top + 0.03, 1.42);
  // Lamp
  rod(g, 0.09, 0.11, 0.03, silver, 0.72, top + 0.045, 1.34);
  rod(g, 0.012, 0.012, 0.32, silver, 0.72, top + 0.2, 1.34);
  const shade = mesh(g, new CylinderGeometry(0.08, 0.08, 0.34, 20, 1, false, 0, Math.PI), standard({ color: 0x1f9fc4, emissive: 0x0c4a5e }), 0.72, top + 0.37, 1.34);
  shade.rotation.z = Math.PI / 2;
  const pool = new PointLight(0x8fe4ff, 0.18, 2.5);
  pool.position.set(0.72, top + 0.34, 1.34);
  g.add(pool);
  model(g, 'chair', FLOOR, 0.66);
  workstation(g, top);
}

/** An unseen box that stands in as the hotspot for a model, before and after it loads. */
function standIn(scene: Scene, id: string, on: Group, w: number, h: number, d: number, x: number, y: number, z: number) {
  const body = hotspot(scene, id, on, w, h, d, x, y, z, black);
  body.material.visible = false;
  return body;
}

const spine = (color: number) => standard({ color, roughness: 0.55, metalness: 0.1 });

function model(parent: Object3D, name: string, y: number, z: number) {
  // Cloned per model, so that highlighting one does not light the others.
  const body = lacquer.clone();
  body.userData.rest = 0;
  body.userData.lit = 0x0d3a58;
  const materials: Record<string, MeshStandardMaterial | MeshBasicMaterial> = {
    lacquer: body,
    silver: standard({ color: 0xc0c8d8, metalness: 0.9, roughness: 0.38, flatShading: true }),
    black,
    wood: standard({ color: 0x2e1710, roughness: 0.4, metalness: 0.15 }),
    leather: standard({ color: 0x1c2b5c, roughness: 0.48, metalness: 0.15 }),
    neon: new MeshBasicMaterial({ color: art.CYAN }),
    glass: standard({ color: 0x9fdcff, transparent: true, opacity: 0.13, roughness: 0.3, metalness: 0.4, depthWrite: false }),
    book0: spine(0x24398c),
    book1: spine(0x6a2a72),
    book2: spine(0x127488),
    book3: spine(0x8c94a8),
    book4: spine(0x2a2a48),
  };
  // The desk top sits right under the chandelier light, so it has to be matte to avoid glare.
  if (name === 'desk') {
    const matte = standard({ color: 0x070a1a, roughness: 0.85, metalness: 0 });
    materials.black = matte;
    body.roughness = 0.75;
    body.metalness = 0.1;
  }
  new GLTFLoader().load(asset(`models/${name}.glb`), ({ scene: loaded }) => {
    loaded.position.set(0, y, z);
    loaded.traverse((part) => {
      if (part instanceof Mesh) part.material = materials[(part.material as MeshStandardMaterial).name];
    });
    parent.add(loaded);
  });
}

function westWall(scene: Scene) {
  const g = wall(scene, 'west');
  // Door leading to the fine art gallery (tools/architecture.py)
  const door = standIn(scene, 'fineart', g, 1.46, 2.82, 0.14, 2.2, FLOOR + 1.41, 0.07);
  model(door, 'door', -1.41, -0.07);
  picture(door, 0.62, 0.14, art.plate('FINE ART'), 0, 2.22 - 1.41, -0.012);

  // Bookshelf and résumé case, modelled in Blender (tools/furniture.py)
  const skills = standIn(scene, 'skills', g, 1.86, 2.55, 0.46, -2, FLOOR + 1.275, 0.23);
  model(skills, 'bookshelf', -1.275, -0.23);
  picture(skills, 0.66, 0.11, art.plate('SKILLS'), 0, 2.18 - 1.275, 0.14);

  const stand = standIn(scene, 'resume', g, 0.92, 1.63, 0.62, 0, FLOOR + 0.815, 0.45);
  model(stand, 'case', -0.815, 0);
  const page = picture(stand, 0.34, 0.45, art.dossier, 0, 1.17 - 0.815, -0.02);
  page.rotation.x = -0.4;
}

// Modelled in Blender (tools/chandelier.py). An unseen volume stands in for it as the hotspot, so it
// can be picked and highlighted before the model has loaded.
function chandelier(scene: Scene) {
  const hub = mesh(scene, new CylinderGeometry(0.8, 0.55, 0.8, 24), standard({ visible: false }), 0, CEILING - 0.42);
  hub.name = 'trusted';
  hub.userData.discAt = CEILING - 0.02;

  const crystal = standard({ color: 0x8fa6d8, emissive: 0x1c2a58, metalness: 0.4, roughness: 0.4, flatShading: true });
  crystal.userData.rest = 0x1c2a58;
  const chrome = standard({ color: 0xc8d0e0, metalness: 0.95, roughness: 0.28, flatShading: true });
  const materials: Record<string, MeshStandardMaterial | MeshBasicMaterial> = { silver: chrome, crystal, neon: new MeshBasicMaterial({ color: art.CYAN }) };

  new GLTFLoader().load(asset('models/chandelier.glb'), ({ scene: model }) => {
    model.position.y = 0.42;
    model.traverse((part) => {
      if (part instanceof Mesh) part.material = materials[(part.material as MeshStandardMaterial).name];
    });
    hub.add(model);
  });
}

function ceilingAndFloor(scene: Scene) {
  const inlay = art.texture(1024, 1024, art.medallion);
  const disc = mesh(scene, new CircleGeometry(1.5, 64), standard({ map: inlay, emissiveMap: inlay, emissive: 0x555555, roughness: 0.5, metalness: 0.4 }), 0, FLOOR + 0.008);
  disc.rotation.x = -Math.PI / 2;
  disc.name = 'testimonials';
  disc.userData.discAt = FLOOR + 0.004;

  chandelier(scene);
  for (let i = 0; i < 16; i++) {
    const long = i % 2 === 0;
    const ray = box(scene, 0.035, 0.012, long ? 1.1 : 0.7, silver, 0, CEILING - 0.01);
    ray.geometry.translate(0, 0, long ? 0.75 : 0.55);
    ray.rotation.y = (i * Math.PI) / 8;
  }
}

export function buildRoom(renderer: WebGLRenderer) {
  const scene = new Scene();
  scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.25;

  shell(scene);
  portfolio(scene);
  fireplace(scene);
  study(scene);
  westWall(scene);
  ceilingAndFloor(scene);
  shadows(scene);

  const key = new DirectionalLight(0x8090ff, 0.35);
  key.position.set(1, 2, 1.5);
  const lamp = new PointLight(0xc8d4ff, 4, 12);
  lamp.position.set(0, CEILING - 1.5, 0);
  scene.add(new HemisphereLight(0x6070c0, 0x101030, 0.7), key, lamp);

  return scene;
}
