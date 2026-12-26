import data from './hotspots.json';
import type { Hotspot } from './hotspots';

const SEEN = 'hint-seen';

export function showHint(canvas: HTMLElement) {
  // Storage can be blocked; the hint then shows on every visit.
  try {
    if (localStorage.getItem(SEEN)) return;
  } catch {}
  const hint = document.querySelector<HTMLElement>('#hint')!;
  hint.textContent = matchMedia('(pointer: coarse)').matches
    ? 'Drag to look around. Pinch to zoom. Tap a frame to highlight it, tap again to open.'
    : 'Drag to look around. Scroll to zoom. Click a frame to open it.';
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
  const add = (tag: string, text: string) => {
    const element = main.appendChild(document.createElement(tag));
    element.textContent = text;
    return element;
  };
  add('h1', 'Digital Elegance');
  add('p', 'The 3D office needs WebGL, which this browser does not have. Everything is listed below.');
  for (const spot of data as Hotspot[]) {
    const heading = add('h2', spot.label);
    if (spot.url && spot.url !== '#') {
      const link = document.createElement('a');
      link.href = spot.url;
      link.textContent = spot.label;
      heading.replaceChildren(link);
    } else add('p', spot.panel ?? 'Placeholder project. No link yet.').style.whiteSpace = 'pre-line';
    for (const { text, href } of spot.links ?? []) {
      const link = add('p', '').appendChild(document.createElement('a'));
      link.href = href;
      link.textContent = text;
    }
  }
  main.hidden = false;
  for (const id of ['#scene', '#menu', '#loading']) document.querySelector<HTMLElement>(id)!.hidden = true;
}
