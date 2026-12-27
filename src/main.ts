import { HalfFloatType, PerspectiveCamera, Vector2, WebGLRenderer, WebGLRenderTarget } from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { showFallback, showHint } from './extras';
import { createHotspots } from './hotspots';
import './style.css';
import { animations, buildRoom } from './room';

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;

function start(renderer: WebGLRenderer) {
  const camera = new PerspectiveCamera(70, 1, 0.1, 50);
  const scene = buildRoom(renderer);

  // Multisampled target, because the post-processing bypasses the canvas antialiasing.
  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new Vector2(1, 1), 0.38, 0.45, 1.15));
  composer.addPass(new OutputPass());

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let dirty = true;
  let drawn = 0;
  function render() {
    dirty = true;
  }

  // Full rate while the view changes; about 30 fps for the fire and rain otherwise.
  let last = 0;
  renderer.setAnimationLoop((ms) => {
    hotspots.tick(Math.min((ms - last) / 1000, 0.05));
    last = ms;
    if (!dirty && (still.matches || ms - drawn < 30)) return;
    dirty = false;
    drawn = ms;
    if (!still.matches) for (const animate of animations) animate(ms / 1000);
    composer.render();
  });

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    const ratio = Math.min(devicePixelRatio, 1.5);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    render();
    hotspots.place();
  }

  const hotspots = createHotspots(scene, camera, canvas, render);
  addEventListener('resize', resize);
  resize();
  canvas.focus();

  // The first frame compiles the shaders, so lift the loading screen after it.
  composer.render();
  const loading = document.querySelector('#loading')!;
  loading.classList.add('done');
  setTimeout(() => loading.remove(), 800);
  showHint(canvas);
}

// Let the loading screen paint before the room is built, which blocks for a moment.
// Canvas textures draw with the web fonts, so those have to arrive first.
const fonts = ['1em "Poiret One"', '1em "Josefin Sans"', '600 1em "Josefin Sans"'].map((f) => document.fonts.load(f));

Promise.allSettled(fonts).then(() => setTimeout(() => {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas });
  } catch {
    showFallback();
    return;
  }
  start(renderer);
}, 50));
