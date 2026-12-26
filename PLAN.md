# 360 Office: "Art Techo" Portfolio

A night-time Art Deco office with a cyberpunk twist. Candidate replacement for digitalelegance.com.

## Scope
- Fixed viewpoint; look around 360°, including floor and ceiling
- Built from scratch
- Possible later: walking

## Controls
| Action | Desktop | Touch |
|---|---|---|
| Look | Click and drag | Press and drag |
| Zoom (limited field of view) | Scroll wheel | Pinch |
| Highlight | Hover | First tap |
| Open | Click | Second tap or tap label |

- Movement under 6px is a click; more is a drag
- Keyboard: arrows, +/-, Tab, Enter
- Returning from a link restores the view

## Art direction
- Base: dark navy `#0B1330`; accent: silver `#C0C8D8`
- Glow: cyan `#35D6FF`; optional magenta `#FF3DAE`
- Deco: sunbursts, chevrons, stepped forms, fluted columns, geometric inlay
- Cyber: neon trim in the silver lines, circuit-pattern inlays, holographic labels, rain on the window

## Room layout (proposed)
| Surface | Content | Link |
|---|---|---|
| North wall | Portfolio wall: framed project pictures | Each project |
| East wall | Blue-flame fireplace; framed portrait above | About me |
| South wall | Window on a rainy neon skyline; desk with 1920s candlestick phone | Contact |
| West wall | Door, bookshelf, display case holding a dossier | Resume |
| Ceiling | Stepped sunburst chandelier | None yet |
| Floor | Silver-inlaid medallion | None yet |

## Tech
- Vite, TypeScript, Three.js; static, no backend
- `hotspots.json`: name, label, URL, image per link
- Room modelled in code first; Blender glTF for detailed props (phone, chandelier)
- Baked lighting, selective bloom, shader flame, compressed textures
- Plain link menu and text fallback for accessibility, SEO and no WebGL

## Phases
1. Grey-box room with controls; test on phone
2. Hotspots and highlighting
3. Art: materials, walls, furniture, props
4. Night lighting, fireplace, rain, bloom
5. Loading screen, hint, menu, meta tags
6. Performance, browser testing, preview deploy
7. Domain switch, with redirects for existing digitalelegance.com URLs

## Panels
Resume and About open as in-room overlay panels with placeholder text.

## Placeholder projects
3×3 grid on the north wall; each links to `#` until replaced.

| # | Title |
|---|---|
| 1 | Project 01 |
| 2 | Project 02 |
| 3 | Project 03 |
| 4 | Project 04 |
| 5 | Project 05 |
| 6 | Project 06 |
| 7 | Project 07 |
| 8 | Project 08 |
| 9 | Project 09 |

## Contact
The phone opens a panel with contact details and a form. The form posts JSON to `VITE_CONTACT_ENDPOINT`. Owner will connect it later, possibly reusing what runs at digitalelegance.com/finecode.

## Inactive for now
Ceiling and floor are decorative, with no highlight or link.

## Hosting
RackNerd VPS: Nginx; upload the static `dist/` build and serve it over HTTPS. Preview on a subdomain before switching the domain.

## Open items
- Sound (suggested: fire and rain, off by default)
- VPS OS
- Pages on digitalelegance.com to keep
