import { PerspectiveCamera, WebGLRenderer } from 'three';
import { createHotspots } from './hotspots';
import { buildRoom } from './room';

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const renderer = new WebGLRenderer({ canvas, antialias: true });
const camera = new PerspectiveCamera(70, 1, 0.1, 50);
const scene = buildRoom(renderer);

let queued = false;
function render() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    renderer.render(scene, camera);
  });
}

function resize() {
  const { clientWidth: w, clientHeight: h } = canvas;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  render();
  hotspots.place();
}

const hotspots = createHotspots(scene, camera, canvas, render);
addEventListener('resize', resize);
resize();
canvas.focus();
