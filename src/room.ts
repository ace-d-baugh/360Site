import {
  BackSide, BoxGeometry, CylinderGeometry, DirectionalLight, EdgesGeometry, HemisphereLight,
  LineBasicMaterial, LineSegments, Mesh, MeshLambertMaterial, Scene,
} from 'three';

// Metres. The camera is at the origin, at eye height.
export const ROOM = { width: 8, height: 3.6, depth: 8, eye: 1.6 };

const FLOOR = -ROOM.eye;
const HALF = ROOM.width / 2;
const edges = new LineBasicMaterial({ color: 0xc0c8d8 });

const material = (color: number) => new MeshLambertMaterial({ color });

function outline(mesh: Mesh) {
  mesh.add(new LineSegments(new EdgesGeometry(mesh.geometry), edges));
  return mesh;
}

function box(w: number, h: number, d: number, x: number, y: number, z: number, color = 0x8a8f9a) {
  const mesh = outline(new Mesh(new BoxGeometry(w, h, d), material(color)));
  mesh.position.set(x, y, z);
  return mesh;
}

function named(name: string, mesh: Mesh) {
  mesh.name = name;
  return mesh;
}

export function buildRoom() {
  const scene = new Scene();

  // Face order: +x (east), -x (west), ceiling, floor, +z (south), -z (north)
  const shell = new Mesh(
    new BoxGeometry(ROOM.width, ROOM.height, ROOM.depth),
    [0x5d6577, 0x555d6f, 0x3d4354, 0x2e3342, 0x656d80, 0x6d758a].map(
      (color) => new MeshLambertMaterial({ color, side: BackSide }),
    ),
  );
  shell.position.y = FLOOR + ROOM.height / 2;
  outline(shell);
  scene.add(shell);

  // North: 3x3 portfolio wall
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++)
      scene.add(named(`project-0${row * 3 + col + 1}`, box(1.2, 0.75, 0.06, (col - 1) * 1.6, 1 - row, -HALF + 0.03)));

  // East: fireplace and portrait
  scene.add(box(0.4, 1.3, 2, HALF - 0.2, FLOOR + 0.65, 0));
  scene.add(box(0.02, 0.8, 1.2, HALF - 0.41, FLOOR + 0.45, 0, 0x2f7fd0));
  scene.add(named('about', box(0.06, 1.1, 0.85, HALF - 0.03, 0.6, 0)));

  // South: window, desk, phone
  scene.add(box(4, 2, 0.04, 0, 0.3, HALF - 0.02, 0x18244a));
  scene.add(box(1.8, 0.08, 0.8, 0, FLOOR + 0.76, 2.6));
  for (const x of [-0.75, 0.75]) scene.add(box(0.2, 0.72, 0.7, x, FLOOR + 0.36, 2.6));
  scene.add(box(0.16, 0.34, 0.16, 0.5, FLOOR + 0.97, 2.6, 0x30343e));

  // West: door, bookshelf, display case
  scene.add(box(0.06, 2.4, 1.1, -HALF + 0.03, FLOOR + 1.2, -2.2));
  scene.add(box(0.4, 2.2, 1.6, -HALF + 0.2, FLOOR + 1.1, 2));
  scene.add(named('resume', box(0.6, 1, 0.9, -HALF + 0.3, FLOOR + 0.5, 0)));

  // Ceiling chandelier and floor medallion
  for (const [radius, y] of [[0.9, 1.95], [0.6, 1.85], [0.3, 1.75]]) {
    const tier = outline(new Mesh(new CylinderGeometry(radius, radius, 0.1, 12), material(0xaab2c2)));
    tier.position.y = y;
    scene.add(tier);
  }
  const medallion = outline(new Mesh(new CylinderGeometry(1.4, 1.4, 0.02, 16), material(0x4a5168)));
  medallion.position.y = FLOOR + 0.01;
  scene.add(medallion);

  const sun = new DirectionalLight(0xffffff, 1.2);
  sun.position.set(1, 2, 1.5);
  scene.add(new HemisphereLight(0xdfe6ff, 0x404050, 1.8), sun);

  return scene;
}
