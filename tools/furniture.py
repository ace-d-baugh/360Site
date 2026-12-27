"""Builds public/models/bookshelf.glb, case.glb, desk.glb and chair.glb. Run: pip install bpy && python tools/furniture.py

Each stands on its origin with its front towards -Y (+Z in glTF). The site swaps in materials by name.
"""
from math import cos, pi, sin
from pathlib import Path
from random import Random

import bpy
import bmesh
from mathutils import Vector

OUT = Path(__file__).resolve().parent.parent / 'public/models'
NAMES = ['lacquer', 'silver', 'black', 'neon', 'glass', 'leather', 'wood', 'crystal', 'glow', 'book0', 'book1', 'book2', 'book3', 'book4']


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
    """A breakfront bookcase: open shelves over four cabinet doors. Its back is at y = 0."""
    parts, rnd = reset(), Random(9)

    def face(name, w, h, x, z, front, back=0.0, bevel=0.004):
        box(parts, name, (w, front - back, h), (x, -(front + back) / 2, z), bevel)

    def stud(x, z, front, size=0.062):
        bm = bmesh.new()
        r = size / 2
        base = [bm.verts.new((x + dx * r, -front, z + dz * r)) for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        tip = bm.verts.new((x, -front - size * 0.3, z))
        for i in range(4):
            bm.faces.new((base[i], base[(i + 1) % 4], tip))
        bm.faces.new(base[::-1])
        add(parts, 'silver', bm)

    def trace(points, y, name='silver', w=0.005):
        for (x0, z0), (x1, z1) in zip(points, points[1:]):
            beam(parts, name, (x0, -y, z0), (x1, -y, z1), (w, 0.003), bevel=0)

    posts = (-0.905, -0.385, 0.385, 0.905)
    bays = ((-0.645, 0.43), (0.0, 0.68), (0.645, 0.43))  # centre and clear width
    shelves = (0.95, 1.29, 1.62, 1.96, 2.30)

    # Plinth and cabinet carcass
    face('lacquer', 1.96, 0.075, 0, 0.0375, 0.50)
    face('silver', 1.94, 0.012, 0, 0.081, 0.495)
    face('lacquer', 1.88, 0.83, 0, 0.50, 0.44)
    for x in posts:
        face('lacquer', 0.1, 0.80, x, 0.485, 0.475, 0.40, 0.006)
        for dx in (-0.022, 0, 0.022):
            face('black', 0.008, 0.62, x + dx, 0.48, 0.479, 0.47, 0)
        stud(x, 0.13, 0.475)
        stud(x, 0.85, 0.475)

    # Doors: upholstered panels with stepped silver borders and faceted handles
    for x, w, handle in ((-0.645, 0.40, 1), (-0.168, 0.322, 1), (0.168, 0.322, -1), (0.645, 0.40, -1)):
        face('lacquer', w, 0.70, x, 0.49, 0.455, 0.43)
        hw, lo, hi, n = w / 2 - 0.045, 0.19, 0.79, 0.035
        face('leather', hw * 2, hi - lo, x, (lo + hi) / 2, 0.459, 0.45, 0.002)
        trace([(x - hw + n, lo), (x + hw - n, lo), (x + hw - n, lo + n), (x + hw, lo + n), (x + hw, hi - n),
               (x + hw - n, hi - n), (x + hw - n, hi), (x - hw + n, hi), (x - hw + n, hi - n), (x - hw, hi - n),
               (x - hw, lo + n), (x - hw + n, lo + n), (x - hw + n, lo)], 0.461, w=0.009)
        trace([(x - hw * 0.5, hi - 0.05), (x, hi - 0.12), (x, hi - 0.2)], 0.461)
        trace([(x + hw * 0.3, hi - 0.05), (x + hw * 0.55, hi - 0.1)], 0.461)
        for cx in (x - hw, x + hw):
            for cz in (lo, hi):
                stud(cx, cz, 0.458, 0.042)
        hx = x + handle * (w / 2 - 0.028)
        prism(parts, 'silver', ((0.006, 0.43), (0.018, 0.46), (0.018, 0.55), (0.006, 0.58)), 6, (hx, -0.475))

    # Counter ledge
    face('silver', 1.96, 0.016, 0, 0.892, 0.50)
    face('lacquer', 1.98, 0.042, 0, 0.921, 0.505)
    face('silver', 1.96, 0.010, 0, 0.947, 0.50)
    trace([(-0.09, 0.93), (-0.04, 0.93), (0, 0.905), (0.04, 0.93), (0.09, 0.93)], 0.508, w=0.007)

    # Upper case: back with circuit traces, sides, fluted posts
    face('black', 1.86, 1.72, 0, 1.80, 0.025)
    for x in posts:
        face('lacquer', 0.09, 1.70, x, 1.80, 0.375, 0.02, 0.006)
        for dx in (-0.022, 0, 0.022):
            face('silver' if dx == 0 else 'black', 0.007, 1.48, x + dx, 1.78, 0.379, 0.37, 0)
        stud(x, 1.01, 0.375)
        stud(x, 2.58, 0.375)
    for cx, w in bays:
        for z in shelves[:-1] + (shelves[-1],):
            for side in (-1, 1):
                for k in range(3):
                    x = cx + side * (0.03 + k * w * 0.13)
                    trace([(x, z + 0.02), (x, z + 0.11 + k * 0.03), (x + side * 0.05, z + 0.17 + k * 0.03), (x + side * 0.05, z + 0.3)], 0.028)
        for z in shelves[1:]:
            face('lacquer', w + 0.02, 0.028, cx, z - 0.014, 0.345, 0.02)
            face('silver', w, 0.012, cx, z - 0.012, 0.353, 0.34, 0)
        # Stepped corners at the head of each opening
        for side in (-1, 1):
            for i, (sw, sh) in enumerate(((0.13, 0.035), (0.085, 0.07), (0.045, 0.11))):
                face('lacquer', sw, sh, cx + side * (w / 2 - sw / 2), 2.65 - sh / 2, 0.36 - i * 0.002, 0.30, 0.002)
            e = cx + side * w / 2
            trace([(e - side * 0.175, 2.645), (e - side * 0.13, 2.645), (e - side * 0.13, 2.61), (e - side * 0.085, 2.61),
                   (e - side * 0.085, 2.575), (e - side * 0.045, 2.575), (e - side * 0.045, 2.53)], 0.364, w=0.007)
        face('neon', w - 0.3, 0.006, cx, 2.643, 0.30, 0.29, 0)

    # Books, bookends and curios. Keys are (bay, shelf).
    def books(x, width, floor, tall=0.27):
        end = x + width
        while x < end - 0.02:
            w, h = rnd.uniform(0.028, 0.044), rnd.uniform(tall - 0.05, tall)
            face(f'book{rnd.randrange(5)}', w, h, x + w / 2, floor + h / 2, 0.29, 0.07, 0.006)
            for t in (0.14, 0.24, 0.8):
                face('silver', w * 0.84, 0.007, x + w / 2, floor + h * t, 0.292, 0.288, 0)
            x += w + 0.003

    def stack(cx, floor, n):
        for i in range(n):
            w, z = 0.19 - i * 0.014, floor + 0.019 + i * 0.038
            face(f'book{rnd.randrange(5)}', w, 0.035, cx, z, 0.29, 0.10, 0.006)
            face('silver', 0.007, 0.028, cx - w * 0.32, z, 0.292, 0.288, 0)

    def bookend(x, floor, side):
        for i in range(3):
            trace([(x + side * i * 0.022, floor), (x + side * i * 0.022, floor + 0.13 - i * 0.035),
                   (x + side * (i * 0.022 + 0.035), floor + 0.095 - i * 0.035)], 0.2, w=0.012)
        face('silver', 0.085, 0.012, x + side * 0.035, floor + 0.006, 0.24, 0.16)

    def globe(x, floor, r):
        at = (x, -0.2)
        prism(parts, 'silver', ((r * 0.8, floor), (r * 0.3, floor + 0.022), (0.006, floor + 0.03), (0.006, floor + 0.055)), 12, at)
        c = floor + 0.055 + r
        prism(parts, 'glass', [(r * sin(pi * k / 8) + 0.002, c - r * cos(pi * k / 8)) for k in range(9)], 14, at, bevel=0)
        for i in range(32):  # meridian ring
            a, a2 = 2 * pi * i / 32, 2 * pi * (i + 1) / 32
            q = r + 0.012
            beam(parts, 'silver', (x + q * cos(a) * 0.8, -0.2, c + q * sin(a)), (x + q * cos(a2) * 0.8, -0.2, c + q * sin(a2)), (0.006, 0.006), bevel=0)

    def tablet(x, floor):
        face('silver', 0.13, 0.025, x, floor + 0.0125, 0.25, 0.17)
        face('glass', 0.11, 0.16, x, floor + 0.105, 0.22, 0.20)
        for i in range(6):
            face('neon', 0.075 - (i % 3) * 0.012, 0.004, x, floor + 0.16 - i * 0.02, 0.222, 0.22, 0)

    top, low, mid, high, under = shelves
    books(-0.80, 0.19, under); bookend(-0.515, under, -1)
    stack(-0.14, under, 3); globe(0.18, under, 0.062)
    books(0.50, 0.19, under); bookend(0.71, under, 1)
    stack(-0.73, high, 2); books(-0.60, 0.13, high); globe(-0.74, high + 0.076, 0.03)
    books(-0.33, 0.13, high); bookend(-0.19, high, 1); globe(0.01, high, 0.038); tablet(0.20, high)
    globe(0.52, high, 0.052); books(0.65, 0.17, high)
    books(-0.84, 0.17, mid); tablet(-0.56, mid)
    books(-0.33, 0.13, mid); globe(-0.06, mid, 0.034); bookend(0.11, mid, 1); books(0.17, 0.16, mid)
    prism(parts, 'silver', ((0.028, mid), (0.028, mid + 0.09)), 8, (0.52, -0.2)); tablet(0.72, mid)
    bookend(-0.80, low, 1); books(-0.69, 0.22, low)
    bookend(-0.29, low, 1); stack(0.0, low, 1); tablet(0.0, low + 0.038); bookend(0.22, low, -1); books(0.23, 0.1, low)
    stack(0.645, low, 3); prism(parts, 'silver', ((0.032, low + 0.114), (0.032, low + 0.17)), 8, (0.645, -0.2))
    books(-0.84, 0.19, top); bookend(-0.62, top, 1)
    books(-0.33, 0.17, top); globe(0.17, top, 0.07); stack(-0.04, top, 1)
    globe(0.50, top, 0.035); books(0.60, 0.21, top)

    # Cornice and stepped pediment
    face('lacquer', 1.90, 0.12, 0, 2.71, 0.40)
    face('silver', 1.92, 0.012, 0, 2.70, 0.41)
    face('silver', 1.92, 0.012, 0, 2.745, 0.41)
    face('lacquer', 1.96, 0.05, 0, 2.795, 0.43, bevel=0.01)
    face('silver', 1.98, 0.014, 0, 2.827, 0.44)
    face('lacquer', 2.02, 0.04, 0, 2.854, 0.455, bevel=0.012)
    for x in posts:
        face('lacquer', 0.11, 0.12, x, 2.71, 0.42)
        stud(x, 2.71, 0.42, 0.07)
    for w, z, h in ((1.30, 2.874, 0.07), (0.82, 2.944, 0.055)):
        face('lacquer', w, h, 0, z + h / 2, 0.39, 0.30, 0.008)
        face('silver', w + 0.02, 0.012, 0, z + h, 0.40, 0.30)
    for side in (-1, 1):
        trace([(side * 0.95, 2.89), (side * 0.70, 2.89), (side * 0.66, 2.925), (side * 0.45, 2.925)], 0.40, w=0.009)
    trace([(-0.14, 2.775), (-0.05, 2.775), (0, 2.745), (0.05, 2.775), (0.14, 2.775)], 0.445, w=0.008)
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


def beam(parts, name, p0, p1, size0, size1=None, bevel=0.003):
    """A bar from p0 to p1, its rectangular section (width along x, depth) tapering from size0 to size1."""
    d = Vector(p1) - Vector(p0)
    side = Vector((1, 0, 0)) - d.normalized() * d.normalized().x
    side.normalize()
    other = d.normalized().cross(side)
    bm = bmesh.new()
    ends = []
    for at, (w, h) in ((Vector(p0), size0), (Vector(p1), size1 or size0)):
        ends.append([bm.verts.new(at + side * (sx * w / 2) + other * (sy * h / 2))
                     for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    low, high = ends
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((low[i], low[j], high[j], high[i]))
    bm.faces.new(low[::-1])
    bm.faces.new(high)
    add(parts, name, bm, min(bevel, min(size0) * 0.3, min(size1 or size0) * 0.3))


def path(parts, name, points, sizes, bevel=0.003):
    for i in range(len(points) - 1):
        beam(parts, name, points[i], points[i + 1], sizes[i], sizes[i + 1], bevel)


def chair():
    """A walnut armchair with navy upholstery and silver inlay, facing -Y."""
    parts = reset()
    # Back: raked, with a stepped crest. `back` maps a point on its face to space.
    def back(x, z, out=0.0):
        return (x, 0.20 + (z - 0.5) * 0.16 - out, z)

    def panel(name, outline, front, rear, bevel):
        bm = bmesh.new()
        a = [bm.verts.new(back(x, z, front)) for x, z in outline]
        b = [bm.verts.new(back(x, z, rear)) for x, z in outline]
        for i in range(len(outline)):
            j = (i + 1) % len(outline)
            bm.faces.new((a[i], a[j], b[j], b[i]))
        bm.faces.new(a)
        bm.faces.new(b[::-1])
        add(parts, name, bm, bevel)

    def line(points, out, w=0.009, name='silver'):
        for p, q in zip(points, points[1:]):
            beam(parts, name, back(*p, out), back(*q, out), (w, w * 0.6), bevel=0)

    def mirrored(points, out, w=0.009):
        line(points, out, w)
        line([(-x, z) for x, z in points], out, w)

    crest = [(-0.30, 0.50), (0.30, 0.50), (0.32, 1.33), (0.25, 1.35), (0.20, 1.45),
             (-0.20, 1.45), (-0.25, 1.35), (-0.32, 1.33)]
    panel('wood', crest, 0.02, -0.035, 0.012)
    panel('leather', [(-0.245, 0.56), (0.245, 0.56), (0.265, 1.14), (-0.265, 1.14)], 0.055, 0.0, 0.022)
    panel('leather', [(-0.265, 1.155), (0.265, 1.155), (0.255, 1.30), (0.18, 1.395), (-0.18, 1.395), (-0.255, 1.30)], 0.065, 0.0, 0.026)
    mirrored([(0.0, 1.427), (0.19, 1.427), (0.24, 1.33), (0.293, 1.315), (0.282, 0.78)], 0.026, 0.013)
    for dx, dz in ((0, 0), (0.022, -0.022)):
        mirrored([(0.30 - dx, 1.27 + dz), (0.262 - dx, 1.27 + dz), (0.262 - dx, 1.318 + dz)], 0.028)
    # Stitched chevrons
    for k in range(2):
        d = k * 0.028
        mirrored([(0.0, 0.93 - d), (0.085 - d * 0.3, 1.02 - d), (0.085 - d * 0.3, 1.13)], 0.057, 0.005)
        mirrored([(0.15 + d, 0.57), (0.15 + d, 0.84), (0.20 + d * 0.6, 0.91), (0.20 + d * 0.6, 1.06), (0.245, 1.11)], 0.057, 0.005)
        mirrored([(0.05 + d, 0.57), (0.05 + d, 0.76), (0.09 + d, 0.82), (0.09 + d, 0.94)], 0.057, 0.005)
        mirrored([(0.13 + d, 1.18), (0.13 + d, 1.27), (0.09 + d, 1.33), (0.09 + d, 1.385)], 0.067, 0.005)

    # Seat rails, inlaid, with a dropped chevron at the front
    box(parts, 'wood', (0.66, 0.54, 0.085), (0, -0.02, 0.385), 0.01)
    slab(parts, 'leather', 0.62, 0.52, 0.425, 0.525, 0.06, (0, -0.035), 0.012, 8)
    for z in (0.37, 0.403):
        box(parts, 'silver', (0.64, 0.008, 0.009), (0, -0.293, z), 0)
        for side in (-1, 1):
            box(parts, 'silver', (0.008, 0.48, 0.009), (side * 0.333, -0.02, z), 0)
    for side in (-1, 1):
        beam(parts, 'wood', (side * 0.14, -0.293, 0.37), (0, -0.293, 0.315), (0.04, 0.018))
        for dz in (0.0, 0.028):
            beam(parts, 'silver', (side * 0.12, -0.304, 0.385 - dz), (0, -0.304, 0.335 - dz), (0.01, 0.006), bevel=0)
        for dx in (0.11, 0.16, 0.21):  # stitching on the seat
            beam(parts, 'silver', (side * dx, -0.26, 0.527), (side * dx, -0.07, 0.527), (0.005, 0.003), bevel=0)
            beam(parts, 'silver', (side * dx, -0.07, 0.527), (side * (dx - 0.04), 0.03, 0.527), (0.005, 0.003), bevel=0)
            beam(parts, 'silver', (side * (dx - 0.04), 0.03, 0.527), (side * (dx - 0.04), 0.17, 0.527), (0.005, 0.003), bevel=0)

    for side in (-1, 1):
        x = side * 0.32
        # Front legs: corner block with a silver stud, tapered shaft, stepped foot
        box(parts, 'wood', (0.085, 0.085, 0.11), (x, -0.27, 0.385), 0.006)
        box(parts, 'silver', (0.045, 0.012, 0.045), (x, -0.315, 0.385), 0.01)
        beam(parts, 'wood', (x, -0.27, 0.075), (x, -0.27, 0.33), (0.045, 0.045), (0.074, 0.074), 0.005)
        beam(parts, 'silver', (x, -0.27, 0.11), (x, -0.27, 0.31), (0.008, 0.052), (0.008, 0.077), 0)
        for z, w in ((0.0, 0.05), (0.027, 0.056), (0.054, 0.05)):
            box(parts, 'silver', (w, w, 0.024), (x, -0.27, z + 0.012), 0.003)
        # Rear legs sweep back
        beam(parts, 'wood', (x * 0.94, 0.27, 0.06), (x * 0.94, 0.21, 0.40), (0.042, 0.05), (0.06, 0.07), 0.005)
        box(parts, 'silver', (0.05, 0.058, 0.06), (x * 0.94, 0.27, 0.03), 0.004)
        beam(parts, 'wood', (x * 0.94, 0.21, 0.40), back(x * 0.94, 0.62, 0.0), (0.06, 0.07), (0.055, 0.06), 0.005)
        # Curved arm support, arm and scroll
        post = [(x, -0.27, 0.43), (x, -0.245, 0.50), (x, -0.20, 0.56), (x, -0.19, 0.63), (x, -0.215, 0.70)]
        sizes = [(0.07, 0.08), (0.06, 0.07), (0.052, 0.056), (0.052, 0.056), (0.056, 0.06)]
        path(parts, 'wood', post, sizes, 0.008)
        path(parts, 'silver', [(x, y - s[1] / 2, z) for (_, y, z), s in zip(post, sizes)], [(0.014, 0.008)] * 5, 0)
        arm = [(x, -0.23, 0.705), (x, -0.08, 0.715), (x, 0.10, 0.70), back(x * 0.93, 0.76, 0.0)]
        path(parts, 'wood', arm, [(0.066, 0.045), (0.06, 0.04), (0.055, 0.04), (0.05, 0.045)], 0.008)
        slab(parts, 'leather', 0.066, 0.24, 0.732, 0.765, 0.03, (x, -0.05), 0.012)
        for r, w, name in ((0.038, 0.072, 'wood'), (0.026, 0.084, 'silver'), (0.012, 0.096, 'wood')):
            bm = bmesh.new()
            bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=r, radius2=r, depth=w)
            for v in bm.verts:
                v.co = (x + v.co.z, -0.24 + v.co.x, 0.70 + v.co.y)
            add(parts, name, bm, 0.003)
    save(parts, 'chair.glb')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    bookshelf()
    case()
    desk()
    chair()
