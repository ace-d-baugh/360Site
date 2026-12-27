import { faFacebook, faGithub, faInstagram, faLinkedin, faXTwitter } from '@fortawesome/free-brands-svg-icons';
import { faEnvelope, faPhone } from '@fortawesome/free-solid-svg-icons';

// Medium's current mark; Font Awesome's still shows the old "Me" square.
const medium = {
  icon: [640, 360, [], '', 'M180 0a180 180 0 1 1 0 360 180 180 0 1 1 0-360zM470 10c50 0 90 76 90 170s-40 170-90 170-90-76-90-170 40-170 90-170zM610 28c17 0 30 68 30 152s-13 152-30 152-30-68-30-152 13-152 30-152z'],
};

const icons = {
  email: faEnvelope,
  phone: faPhone,
  instagram: faInstagram,
  facebook: faFacebook,
  github: faGithub,
  linkedin: faLinkedin,
  x: faXTwitter,
  medium,
};

export function icon(name: string) {
  const [width, height, , , path] = icons[name as keyof typeof icons].icon;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('aria-hidden', 'true');
  const shape = svg.appendChild(document.createElementNS(ns, 'path'));
  shape.setAttribute('d', String(path));
  return svg;
}
