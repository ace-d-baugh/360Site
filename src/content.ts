import data from './hotspots.json';
import projects from './projects.json';

export interface Link {
  text: string;
  href: string;
}

export interface Section {
  heading?: string;
  text?: string;
  items?: string[];
  links?: Link[];
}

export interface Hotspot {
  id: string;
  label: string;
  sections?: Section[];
  links?: Link[];
  images?: { src: string; alt: string }[];
  form?: boolean;
}

/** Path of a file in public/, wherever the site is served from. */
export const asset = (path: string) => import.meta.env.BASE_URL + path;

export const featured = projects.filter((p) => p.featured).sort((a, b) => a.featured - b.featured);

const links = (p: (typeof projects)[number]): Link[] => [
  ...(p.live ? [{ text: `Visit ${p.title}`, href: p.live }] : []),
  ...(p.code ? [{ text: 'View the code', href: p.code }] : []),
];

export const hotspots: Hotspot[] = [
  ...featured.map((p) => ({
    id: `project-0${p.featured}`,
    label: p.title,
    sections: [{ heading: p.type, text: p.description, links: links(p) }],
  })),
  {
    id: 'projects',
    label: 'All Projects',
    sections: projects.map((p) => ({ heading: p.title, text: p.description, links: links(p) })),
  },
  ...(data as Hotspot[]),
];

function add<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = '') {
  const element = parent.appendChild(document.createElement(tag));
  element.textContent = text;
  return element;
}

function addLinks(parent: HTMLElement, list: Link[] = []) {
  if (!list.length) return;
  const box = add(parent, 'div');
  box.className = 'links';
  for (const { text, href } of list) {
    const a = add(box, 'a', text);
    a.href = href;
    // Web links open in a new tab, so the room stays where it was.
    if (href.startsWith('https:')) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
  }
}

export function renderContent(parent: HTMLElement, spot: Hotspot) {
  for (const section of spot.sections ?? []) {
    if (section.heading) add(parent, 'h3', section.heading);
    if (section.text) add(parent, 'p', section.text);
    if (section.items) {
      const list = add(parent, 'ul');
      for (const item of section.items) add(list, 'li', item);
    }
    addLinks(parent, section.links);
  }
  if (spot.images) {
    const grid = add(parent, 'div');
    grid.className = 'logos';
    for (const { src, alt } of spot.images) {
      const img = add(grid, 'img');
      img.src = asset(src);
      img.alt = alt;
    }
  }
  addLinks(parent, spot.links);
}
