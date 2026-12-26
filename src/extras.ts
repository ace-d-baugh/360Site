import { hotspots, renderContent } from './content';

const SEEN = 'hint-seen';

export function showHint(canvas: HTMLElement) {
  // Storage can be blocked; the hint then shows on every visit.
  try {
    if (localStorage.getItem(SEEN)) return;
  } catch {}
  const hint = document.querySelector<HTMLElement>('#hint')!;
  hint.textContent = matchMedia('(pointer: coarse)').matches
    ? 'Drag to look around. Pinch to zoom. Tap an object to highlight it, tap again to open.'
    : 'Drag to look around. Scroll to zoom. Click a glowing object to open it.';
  hint.hidden = false;
  const events = ['pointerdown', 'keydown', 'wheel'];
  const dismiss = () => {
    hint.hidden = true;
    for (const event of events) canvas.removeEventListener(event, dismiss);
    try {
      localStorage.setItem(SEEN, '1');
    } catch {}
  };
  for (const event of events) canvas.addEventListener(event, dismiss, { passive: true });
}

/** Plain page with the same content, for browsers without WebGL. */
export function showFallback() {
  const main = document.querySelector<HTMLElement>('#fallback')!;
  main.innerHTML =
    '<h1>Digital Elegance</h1><p>The 3D office needs WebGL, which this browser does not have. Everything is listed below.</p>';
  // "All Projects" already covers the featured ones.
  for (const spot of hotspots.filter((s) => !s.id.startsWith('project-'))) {
    main.appendChild(document.createElement('h2')).textContent = spot.label;
    renderContent(main, spot);
  }
  main.hidden = false;
  for (const id of ['#scene', '#menu', '#loading']) document.querySelector<HTMLElement>(id)!.hidden = true;
}
