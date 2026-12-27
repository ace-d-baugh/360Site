"""Builds public/models/bookshelf.glb, case.glb, desk.glb and chair.glb. Run: pip install bpy && python tools/furniture.py

Each stands on its origin with its front towards -Y (+Z in glTF). The site swaps in materials by name.
"""
from math import cos, pi, sin
from pathlib import Path
from random import Random

import bpy
import bmesh

OUT = Path(__file__).resolve().parent.parent / 'public/models'
NAMES = ['lacquer', 'silver', 'black', 'neon', 'glass', 'leather', 'book0', 'book1', 'book2', 'book3', 'book4']


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return {name: (bpy.data.materials.new(name), []) for name in NAMES}


def add(parts, name, bm, bevel=0.0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES', profile=0.5)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    material, objects = parts[name]
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    objects.append(obj)


def box(parts, name, size, at, bevel=0.004, tilt=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    w, d, h = size
    for v in bm.verts:
        x, y, z = v.co.x * w, v.co.y * d, v.co.z * h
        v.co = (at[0] + x * cos(tilt) + z * sin(tilt), at[1] + y, at[2] - x * sin(tilt) + z * cos(tilt))
    add(parts, name, bm, min(bevel, min(size) * 0.3))


def prism(parts, name, profile, sides=8, at=(0, 0), squash=1.0, bevel=0.003):
    """Stacks regular polygons, given as (radius, height)."""
    bm = bmesh.new()
    rings = [[bm.verts.new((at[0] + r * cos(a), at[1] + r * sin(a) * squash, z))
              for a in (2 * pi * (i + 0.5) / sides for i in range(sides))] for r, z in profile]
    for low, high in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            bm.faces.new((low[i], low[j], high[j], high[i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    add(parts, name, bm, bevel)


def save(parts, filename):
    for name, (_, objects) in parts.items():
        if not objects:
            continue
        bpy.ops.object.select_all(action='DESELECT')
        for obj in objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]
        if len(objects) > 1:
            bpy.ops.object.join()
        objects[0].name = name
    bpy.ops.export_scene.gltf(filepath=str(OUT / filename), export_format='GLB', export_texcoords=False)
    print(filename, (OUT / filename).stat().st_size)


def bookshelf():
    parts, rnd = reset(), Random(5)
    # Back panel with a chevron inlay
    box(parts, 'black', (1.56, 0.03, 2.0), (0, -0.015, 1.14))
    for level in range(4):
        z = 0.42 + level * 0.48
        for side in (-1, 1):
            for k in range(3):
                box(parts, 'silver', (0.5, 0.008, 0.008), (side * 0.22, -0.032, z - k * 0.07), 0, side * 0.32)
    # Stepped plinth
    for i, (w, d) in enumerate(((1.86, 0.46), (1.78, 0.43), (1.70, 0.40))):
        box(parts, 'silver' if i == 1 else 'lacquer', (w, d, 0.05), (0, -d / 2, 0.025 + i * 0.05))
    # Fluted pilasters with stepped tops
    for side in (-1, 1):
        x = side * 0.82
        box(parts, 'lacquer', (0.13, 0.40, 1.96), (x, -0.20, 1.13), 0.012)
        for dx in (-0.035, 0, 0.035):
            box(parts, 'silver', (0.016, 0.02, 1.82), (x + dx, -0.405, 1.13))
        for i, w in enumerate((0.17, 0.13, 0.09)):
            box(parts, 'silver' if i % 2 == 0 else 'lacquer', (w, 0.42 - i * 0.02, 0.05), (x, -0.20, 2.135 + i * 0.05))
    # Shelves, each with a silver lip and a light strip beneath
    for level in range(5):
        z = 0.18 + level * 0.48
        box(parts, 'lacquer', (1.52, 0.38, 0.035), (0, -0.19, z))
        box(parts, 'silver', (1.52, 0.012, 0.018), (0, -0.386, z))
        if level:
            box(parts, 'neon', (1.46, 0.008, 0.006), (0, -0.34, z - 0.022), 0)
    # Skyscraper crown and sunburst
    for i, (w, h) in enumerate(((1.54, 0.12), (1.06, 0.11), (0.62, 0.09))):
        z = 2.12 + sum((0.12, 0.11, 0.09)[:i])
        box(parts, 'lacquer', (w, 0.36 - i * 0.04, h), (0, -0.18 + i * 0.01, z + h / 2), 0.01)
        box(parts, 'silver', (w + 0.02, 0.37 - i * 0.04, 0.018), (0, -0.18 + i * 0.01, z + h))
    for i in range(9):
        a = pi * (i + 0.5) / 9
        r = 0.2 if i % 2 == 0 else 0.15
        box(parts, 'silver', (0.016, 0.016, r), (cos(a) * r / 2, -0.17, 2.45 + sin(a) * r / 2), 0, pi / 2 - a)
    prism(parts, 'neon', ((0.02, 2.43), (0.045, 2.47), (0.02, 2.51)), 8, (0, -0.17))
    # Books, leaving room for ornaments
    ornaments = {(1, 2): 'globe', (3, 0): 'obelisk', (0, 1): 'cube', (2, 1): 'fan'}
    for level in range(4):
        floor = 0.18 + level * 0.48 + 0.0175
        for bay in range(3):
            start = -0.73 + bay * 0.49
            kind = ornaments.get((level, bay))
            if kind:
                cx = start + 0.23
                prism(parts, 'silver', ((0.09, floor), (0.07, floor + 0.025)), 8, (cx, -0.2))
                if kind == 'globe':
                    prism(parts, 'silver', ((0.012, floor + 0.025), (0.012, floor + 0.07)), 8, (cx, -0.2), bevel=0)
                    prism(parts, 'glass', [(0.11 * sin(pi * k / 8) + 0.002, floor + 0.18 - 0.11 * cos(pi * k / 8))
                                           for k in range(9)], 12, (cx, -0.2), bevel=0)
                    for i in range(48):  # orbit ring
                        a = 2 * pi * i / 48
                        box(parts, 'neon', (0.02, 0.02, 0.006), (cx + 0.135 * cos(a), -0.2 + 0.135 * sin(a), floor + 0.18), 0)
                elif kind == 'obelisk':
                    prism(parts, 'black', ((0.05, floor + 0.025), (0.03, floor + 0.27), (0.002, floor + 0.33)), 4, (cx, -0.2))
                    prism(parts, 'neon', ((0.052, floor + 0.05), (0.05, floor + 0.062)), 4, (cx, -0.2), bevel=0)
                elif kind == 'cube':
                    box(parts, 'glass', (0.14, 0.14, 0.14), (cx, -0.2, floor + 0.15), 0.01, pi / 4)
                    box(parts, 'neon', (0.05, 0.05, 0.05), (cx, -0.2, floor + 0.15), 0, pi / 4)
                else:
                    for i in range(7):
                        a = pi * (i + 0.5) / 7
                        box(parts, 'silver', (0.03, 0.02, 0.19), (cx + cos(a) * 0.09, -0.2, floor + 0.025 + sin(a) * 0.09), 0.004, pi / 2 - a)
                continue
            x, end = start, start + 0.46
            while x < end - 0.075:
                w, h, d = rnd.uniform(0.032, 0.066), rnd.uniform(0.27, 0.40), rnd.uniform(0.22, 0.28)
                name = f'book{rnd.randrange(5)}'
                box(parts, name, (w, d, h), (x + w / 2, -0.04 - d / 2, floor + h / 2), 0.008)
                for t in ((0.12, 0.84) if rnd.random() < 0.6 else (0.7,)):
                    box(parts, 'silver', (w * 0.82, 0.004, 0.012), (x + w / 2, -0.04 - d - 0.001, floor + h * t), 0)
                x += w + 0.004
            # One book leans against the row
            lean, h = 0.3, 0.3
            box(parts, f'book{rnd.randrange(5)}', (0.04, 0.24, h),
                (x + h * sin(lean) / 2 + 0.008, -0.16, floor + (h * cos(lean) + 0.04 * sin(lean)) / 2), 0.008, -lean)
    save(parts, 'bookshelf.glb')


def case():
    parts = reset()
    # Stepped octagonal foot
    prism(parts, 'black', ((0.42, 0), (0.42, 0.05)), squash=0.72)
    prism(parts, 'silver', ((0.37, 0.05), (0.37, 0.075)), squash=0.72)
    prism(parts, 'lacquer', ((0.33, 0.075), (0.25, 0.15)), squash=0.72)
    prism(parts, 'neon', ((0.256, 0.15), (0.256, 0.162)), squash=0.72, bevel=0)
    # Tapered, fluted column
    prism(parts, 'lacquer', ((0.2, 0.162), (0.15, 0.76)))
    for i in range(8):
        a = 2 * pi * i / 8
        for k in (-1, 0, 1):
            turn = a + k * 0.16
            bm = bmesh.new()
            pts = []
            for r, z in ((0.19, 0.19), (0.146, 0.73)):
                for dr, da in ((0, -0.035), (0.012, 0), (0, 0.035)):
                    pts.append(bm.verts.new(((r + dr) * cos(turn + da), (r + dr) * sin(turn + da), z)))
            for f in ((0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5), (0, 2, 1), (3, 4, 5)):
                bm.faces.new([pts[j] for j in f])
            add(parts, 'silver', bm)
    # Capital that flares out to carry the case
    for name, profile in (('silver', ((0.18, 0.75), (0.18, 0.775))), ('lacquer', ((0.18, 0.775), (0.3, 0.84))),
                          ('silver', ((0.33, 0.84), (0.33, 0.86)))):
        prism(parts, name, profile, squash=0.75)
    box(parts, 'lacquer', (0.9, 0.6, 0.07), (0, 0, 0.895), 0.012)
    box(parts, 'silver', (0.92, 0.62, 0.014), (0, 0, 0.933))
    box(parts, 'neon', (0.82, 0.52, 0.006), (0, 0, 0.855), 0)
    box(parts, 'black', (0.78, 0.48, 0.02), (0, 0, 0.945))
    # Vitrine: glass, silver edges and stepped corners
    box(parts, 'glass', (0.8, 0.5, 0.48), (0, 0, 1.18), 0)
    for x in (-0.4, 0.4):
        for y in (-0.25, 0.25):
            box(parts, 'silver', (0.018, 0.018, 0.48), (x, y, 1.18))
            for i in range(3):
                box(parts, 'silver', (0.07 - i * 0.018, 0.07 - i * 0.018, 0.022), (x, y, 0.95 + i * 0.022))
                box(parts, 'silver', (0.05 - i * 0.012, 0.05 - i * 0.012, 0.018), (x, y, 1.43 + i * 0.018))
        box(parts, 'silver', (0.018, 0.52, 0.022), (x, 0, 1.42))
    for y in (-0.25, 0.25):
        box(parts, 'silver', (0.82, 0.018, 0.022), (0, y, 1.42))
    # Stepped roof
    for i in range(3):
        box(parts, 'glass' if i < 2 else 'silver', (0.66 - i * 0.2, 0.38 - i * 0.11, 0.035), (0, 0, 1.45 + i * 0.035), 0.006)
    prism(parts, 'neon', ((0.012, 1.54), (0.032, 1.575), (0.002, 1.63)), 8)
    save(parts, 'case.glb')


def slab(parts, name, w, d, z0, z1, radius, at=(0, 0), bevel=0.004, steps=6):
    """An upright block with rounded corners."""
    radius = min(radius, w / 2 - 0.001, d / 2 - 0.001)
    corners = ((w / 2 - radius, d / 2 - radius, 0), (-w / 2 + radius, d / 2 - radius, 1),
               (-w / 2 + radius, -d / 2 + radius, 2), (w / 2 - radius, -d / 2 + radius, 3))
    outline = [(at[0] + cx + radius * cos(a), at[1] + cy + radius * sin(a))
               for cx, cy, q in corners for a in ((q + i / steps) * pi / 2 for i in range(steps + 1))]
    bm = bmesh.new()
    low = [bm.verts.new((x, y, z0)) for x, y in outline]
    high = [bm.verts.new((x, y, z1)) for x, y in outline]
    for i in range(len(outline)):
        j = (i + 1) % len(outline)
        bm.faces.new((low[i], low[j], high[j], high[i]))
    bm.faces.new(low[::-1])
    bm.faces.new(high)
    add(parts, name, bm, bevel)


def desk():
    parts = reset()
    # Curved, fluted pedestals on stepped plinths
    for side in (-1, 1):
        x = side * 0.66
        slab(parts, 'black', 0.54, 0.76, 0, 0.04, 0.24, (x, 0))
        slab(parts, 'silver', 0.51, 0.73, 0.04, 0.065, 0.23, (x, 0))
        slab(parts, 'lacquer', 0.47, 0.69, 0.065, 0.70, 0.22, (x, 0))
        for z in (0.12, 0.66):
            slab(parts, 'silver', 0.485, 0.705, z, z + 0.014, 0.227, (x, 0), 0)
        for i in range(-3, 4):  # flutes on the face towards the room
            box(parts, 'silver', (0.011, 0.012, 0.50), (x + i * 0.028, -0.347, 0.39))
        for i in range(3):  # drawers on the sitter's side
            box(parts, 'black', (0.30, 0.012, 0.16), (x, 0.347, 0.20 + i * 0.19))
            box(parts, 'silver', (0.11, 0.02, 0.016), (x, 0.358, 0.24 + i * 0.19))
    # Modesty panel with a sunburst
    box(parts, 'lacquer', (0.86, 0.04, 0.48), (0, -0.26, 0.45), 0.008)
    for i in range(11):
        a = pi * (i + 0.5) / 11
        r = 0.36 if i % 2 == 0 else 0.27
        box(parts, 'silver', (0.012, 0.006, r - 0.08), (cos(a) * (r + 0.08) / 2, -0.283, 0.24 + sin(a) * (r + 0.08) / 2), 0, pi / 2 - a)
    for i in range(12):
        a, b = pi * i / 12, pi * (i + 1) / 12
        box(parts, 'neon', (0.022, 0.006, 0.008), (cos((a + b) / 2) * 0.08, -0.284, 0.24 + sin((a + b) / 2) * 0.08), 0, pi / 2 - (a + b) / 2)
    box(parts, 'silver', (0.84, 0.008, 0.012), (0, -0.282, 0.235))
    box(parts, 'neon', (0.84, 0.006, 0.008), (0, -0.282, 0.215), 0)
    # Stepped, rounded top. Its surface is at 0.81.
    slab(parts, 'lacquer', 1.74, 0.72, 0.70, 0.745, 0.26)
    slab(parts, 'silver', 1.86, 0.82, 0.745, 0.763, 0.30)
    slab(parts, 'lacquer', 1.90, 0.85, 0.763, 0.807, 0.32, bevel=0.012)
    slab(parts, 'black', 0.78, 0.44, 0.806, 0.81, 0.05, (0, 0.14), 0)
    for side in (-1, 1):
        box(parts, 'silver', (0.035, 0.44, 0.006), (side * 0.40, 0.14, 0.811))
    save(parts, 'desk.glb')


def chair():
    """A channel-backed shell chair, facing -Y."""
    parts = reset()
    prism(parts, 'silver', ((0.29, 0), (0.27, 0.025), (0.20, 0.03), (0.18, 0.05), (0.08, 0.065)), 16)
    prism(parts, 'lacquer', ((0.055, 0.06), (0.045, 0.40)), 8)
    for z in (0.14, 0.34):
        prism(parts, 'silver', ((0.062, z), (0.062, z + 0.02)), 8)
    slab(parts, 'silver', 0.62, 0.56, 0.40, 0.43, 0.2)
    slab(parts, 'neon', 0.56, 0.50, 0.394, 0.40, 0.17, bevel=0)
    slab(parts, 'leather', 0.60, 0.54, 0.43, 0.53, 0.2, bevel=0.012, steps=8)
    # Scalloped back: rounded channels that rise to the middle and wrap forwards
    for i in range(-3, 4):
        x, y = i * 0.092, 0.27 - abs(i) ** 2 * 0.014
        top = 1.42 - abs(i) ** 1.6 * 0.075
        slab(parts, 'leather', 0.092, 0.085, 0.46, top, 0.04, (x, y), 0.022)
        slab(parts, 'silver', 0.096, 0.09, top, top + 0.018, 0.042, (x, y))
        slab(parts, 'silver', 0.05, 0.05, top + 0.018, top + 0.036, 0.02, (x, y))
        slab(parts, 'silver', 0.096, 0.09, 0.53, 0.548, 0.042, (x, y))
    for side in (-1, 1):  # arms
        slab(parts, 'silver', 0.03, 0.03, 0.50, 0.70, 0.012, (side * 0.335, -0.14))
        slab(parts, 'leather', 0.075, 0.44, 0.69, 0.745, 0.035, (side * 0.335, 0.03), 0.018)
        slab(parts, 'silver', 0.05, 0.42, 0.675, 0.69, 0.022, (side * 0.335, 0.03))
    save(parts, 'chair.glb')


def chair_fan():
    """Second chair option: a sunburst fan back over a pedestal seat, facing -Y."""
    parts = reset()
    for r, z0, z1, name in ((0.32, 0, 0.03, 'black'), (0.27, 0.03, 0.055, 'silver'), (0.2, 0.055, 0.09, 'lacquer')):
        prism(parts, name, ((r, z0), (r, z1)), 8)
    prism(parts, 'lacquer', ((0.09, 0.09), (0.06, 0.40)), 8)
    prism(parts, 'neon', ((0.085, 0.13), (0.085, 0.145)), 8, bevel=0)
    slab(parts, 'silver', 0.66, 0.56, 0.40, 0.425, 0.1)
    slab(parts, 'leather', 0.62, 0.54, 0.425, 0.53, 0.1, bevel=0.012, steps=8)

    centre, y = 0.86, 0.26

    def wedge(name, a0, a1, r0, r1, depth, at=y):
        bm = bmesh.new()
        arc = [(r, a0 + (a1 - a0) * i / 4) for r, i in [(r1, i) for i in range(5)] + [(r0, i) for i in range(4, -1, -1)]]
        front = [bm.verts.new((r * cos(a), at - depth / 2, centre + r * sin(a))) for r, a in arc]
        back = [bm.verts.new((r * cos(a), at + depth / 2, centre + r * sin(a))) for r, a in arc]
        bm.faces.new(front)
        bm.faces.new(back[::-1])
        for i in range(len(arc)):
            j = (i + 1) % len(arc)
            bm.faces.new((front[i], back[i], back[j], front[j]))
        add(parts, name, bm, 0.006)

    start, span = -0.12 * pi, 1.24 * pi
    step = span / 9
    for i in range(9):
        a = start + i * step
        outer = 0.56 if i % 2 == 0 else 0.51
        wedge('leather', a + 0.012, a + step - 0.012, 0.13, outer, 0.08)
        wedge('silver', a + 0.012, a + step - 0.012, outer, outer + 0.022, 0.095)
        wedge('neon', a + step * 0.3, a + step * 0.7, outer + 0.034, outer + 0.044, 0.02)
    wedge('silver', start, start + span, 0.09, 0.13, 0.1)
    wedge('black', start, start + span, 0.02, 0.09, 0.085)
    slab(parts, 'lacquer', 0.3, 0.08, 0.43, 0.82, 0.03, (0, y))
    for side in (-1, 1):  # stepped waterfall arms
        for i, (h, d) in enumerate(((0.74, 0.30), (0.67, 0.40), (0.60, 0.50))):
            x = side * (0.33 + i * 0.035)
            slab(parts, 'lacquer', 0.034, d, 0.30, h, 0.016, (x, 0.27 - d / 2))
            slab(parts, 'silver', 0.036, d + 0.006, h, h + 0.016, 0.017, (x, 0.27 - d / 2))
    save(parts, 'chair-fan.glb')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    bookshelf()
    case()
    desk()
    chair()
    chair_fan()
