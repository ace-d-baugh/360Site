"""Builds public/models/trophy.glb, phone.glb and lamp.glb. Run: pip install bpy && python tools/artifacts.py

Each stands on its origin with its front towards -Y (+Z in glTF). Measurements are read off reference
pictures in pixels and scaled down to metres.
"""
from math import cos, pi, sin

from furniture import OUT, Vector, add, beam, bmesh, box, path, prism, reset, save, slab

S = 0.00066  # metres per reference pixel


def extrude(parts, name, outline, front, back, bevel=0.002):
    """A flat shape facing front, its outline given as (x, z) and its faces at y = front and y = back."""
    bm = bmesh.new()
    a = [bm.verts.new((x, front, z)) for x, z in outline]
    b = [bm.verts.new((x, back, z)) for x, z in outline]
    for i in range(len(outline)):
        j = (i + 1) % len(outline)
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(a)
    bm.faces.new(b[::-1])
    add(parts, name, bm, bevel)


def lathe(parts, name, profile, at, axis=(0, 0, 1), sides=28, bevel=0.0015):
    """Turns a profile of (radius, distance along the axis) round that axis."""
    turn = Vector(axis).normalized().to_track_quat('Z', 'Y')
    bm = bmesh.new()
    rings = [[bm.verts.new(Vector(at) + turn @ Vector((r * cos(a), r * sin(a), d)))
              for a in (2 * pi * i / sides for i in range(sides))] for r, d in profile]
    for low, high in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            bm.faces.new((low[i], low[j], high[j], high[i]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    add(parts, name, bm, bevel)


def trophy():
    parts = reset()

    def at(px, py):  # picture coordinates to (x, z)
        return ((px - 430) * S, (1075 - py) * S)

    def shape(name, points, front, back, bevel=0.002):
        extrude(parts, name, [at(*p) for p in points], front, back, bevel)

    # Stepped marble base with silver ledges and corner skyscrapers
    slab(parts, 'black', 0.37, 0.21, 0, 0.022, 0.03, steps=1)
    slab(parts, 'silver', 0.35, 0.195, 0.022, 0.038, 0.028, steps=1)
    slab(parts, 'black', 0.32, 0.17, 0.038, 0.11, 0.025, steps=1)
    slab(parts, 'black', 0.28, 0.14, 0.11, 0.137, 0.022, steps=1)
    slab(parts, 'silver', 0.25, 0.115, 0.137, 0.156, 0.018, steps=1)
    for side in (-1, 1):
        for i, h in enumerate((0.06, 0.046, 0.032)):
            box(parts, 'silver', (0.012, 0.012, h), (side * (0.147 - i * 0.012), -0.087, 0.038 + h / 2), 0.002)

    def framed(points, front, back, inner):
        shape('silver', points, front, back, 0.003)
        shape('crystal', inner, front - 0.006, front + 0.004, 0.004)

    # Central arch, the crystal tower behind it, and buttresses stepping out to each side
    framed([(336, 835), (336, 470), (415, 395), (496, 470), (496, 843), (440, 843), (440, 835)], -0.045, 0.01,
           [(366, 830), (366, 488), (415, 443), (466, 488), (466, 830)])
    shape('crystal', [(350, 835), (350, 370), (405, 275), (450, 275), (510, 370), (510, 835)], -0.012, 0.035, 0.006)
    for px in (398, 436):
        shape('silver', [(px, 405), (px, 285), (px + 6, 275), (px + 10, 285), (px + 10, 415)], -0.019, -0.01)
    for side in (-1, 1):
        def mirror(points):
            return [(415 + side * (px - 415), py) for px, py in points]
        shape('crystal', mirror([(470, 835), (470, 390), (560, 450), (560, 835)]), 0.0, 0.03, 0.004)
        shape('silver', mirror([(550, 835), (550, 448), (562, 456), (562, 835)]), -0.004, 0.032)
        for i, (inner, outer, top, front) in enumerate(((496, 545, 530, -0.028), (545, 600, 630, -0.02))):
            shape('crystal', mirror([(inner, 835), (inner, top), (outer, top + 45), (outer, 835)]), front, 0.02)
            for k in range(3):
                px, py = inner + 8 + k * 17, top + 6 + k * 18
                shape('silver', mirror([(px, 835), (px, py), (px + 7, py + 6), (px + 7, 835)]), front - 0.006, front + 0.002, 0.001)
        # The fan of blades at the crown
        for dx, top, lean, low in ((24, 108, 16, 300), (72, 180, 28, 320), (92, 244, 38, 345), (98, 312, 42, 385)):
            base = 415 + side * (dx - 6)
            tip = 415 + side * (dx + lean)
            shape('silver', [(base - 12, low), (base + 12, low), (tip + 17, top + 18 * (side > 0)), (tip - 17, top + 18 * (side < 0))],
                  0.0, 0.014, 0.0025)
    save(parts, 'trophy.glb')


def phone():
    parts = reset()

    def z(py):
        return (1040 - py) * S

    def hexagon(name, w, d, z0, z1, chamfer=0.035, at=(0, 0)):
        bm = bmesh.new()
        x, y = w / 2, d / 2
        outline = [(-x + chamfer, -y), (x - chamfer, -y), (x, -y + chamfer), (x, y - chamfer),
                   (x - chamfer, y), (-x + chamfer, y), (-x, y - chamfer), (-x, -y + chamfer)]
        low = [bm.verts.new((px + at[0], py + at[1], z0)) for px, py in outline]
        high = [bm.verts.new((px + at[0], py + at[1], z1)) for px, py in outline]
        for i in range(8):
            j = (i + 1) % 8
            bm.faces.new((low[i], low[j], high[j], high[i]))
        bm.faces.new(low[::-1])
        bm.faces.new(high)
        add(parts, name, bm, 0.003)

    hexagon('silver', 0.225, 0.185, 0, z(1015))
    hexagon('lacquer', 0.215, 0.175, z(1015), z(955))
    hexagon('silver', 0.205, 0.165, z(955), z(942))
    for i in range(5):  # traces round the plinth
        for y in (-0.089, 0.089):
            box(parts, 'neon', (0.022, 0.002, 0.0025), (-0.066 + i * 0.033, y, z(985) + (i % 2) * 0.008), 0)
    box(parts, 'silver', (0.062, 0.006, 0.022), (0, -0.09, z(988)), 0.002)
    # Sloped body, the dial on its front face
    prism(parts, 'lacquer', ((0.125, z(942)), (0.075, z(775))), 4, squash=0.85)
    prism(parts, 'silver', ((0.06, z(778)), (0.052, z(752))), 4)
    normal = Vector((0, -1, 0.34)).normalized()
    hub = Vector((0, -0.066, z(862)))
    up = Vector((0, 0.34, 1)).normalized()
    right = Vector((1, 0, 0))
    for r, d, name in ((0.052, 0.0, 'silver'), (0.045, 0.006, 'lacquer'), (0.018, 0.011, 'silver'), (0.006, 0.016, 'neon')):
        lathe(parts, name, ((r, 0), (r, 0.006)), hub + normal * d, normal)
    for i in range(10):
        a = -0.2 * pi + i * 0.165 * pi
        spot = hub + (right * cos(a) + up * sin(a)) * 0.033 + normal * 0.012
        lathe(parts, 'silver', ((0.0095, 0), (0.0095, 0.002)), spot, normal, 14, 0)
        lathe(parts, 'neon', ((0.0055, 0), (0.0055, 0.004)), spot, normal, 12, 0)
    for i in range(5):
        a = pi * (0.22 + i * 0.14)
        beam(parts, 'silver', hub + (right * cos(a) + up * sin(a)) * 0.05, hub + (right * cos(a) + up * sin(a)) * 0.078,
             (0.017, 0.006), (0.022, 0.006))
    # Crank
    lathe(parts, 'silver', ((0.014, 0), (0.014, 0.02), (0.008, 0.024)), (0.072, -0.02, z(820)), (1, 0, 0))
    path(parts, 'silver', [(0.098, -0.02, z(820)), (0.11, -0.02, z(755))], [(0.008, 0.008)] * 2)
    lathe(parts, 'black', ((0.009, 0), (0.009, 0.035)), (0.108, -0.02, z(755)), (1, 0, 0))
    # Glowing valves on both shoulders
    for side in (-1, 1):
        for i in range(3):
            x, y = side * 0.083, 0.0 + i * 0.022
            lathe(parts, 'silver', ((0.01, 0), (0.01, 0.008)), (x, y, z(942)))
            lathe(parts, 'neon', ((0.0055, 0), (0.0055, 0.026), (0.002, 0.032)), (x, y, z(942) + 0.008))
            lathe(parts, 'glass', ((0.009, 0), (0.009, 0.03), (0.004, 0.04)), (x, y, z(942) + 0.008))
    # Back: two bells, a striker and a fan badge
    for side in (-1, 1):
        lathe(parts, 'silver', ((0.034, 0), (0.033, 0.008), (0.026, 0.02), (0.01, 0.028), (0.004, 0.032)),
              (side * 0.036, 0.07, z(910)), (0, 1, 0.35))
    for i in range(5):
        box(parts, 'silver', (0.005, 0.012, 0.034), (-0.018 + i * 0.009, 0.072, z(868)), 0.001)
    extrude(parts, 'silver', [(-0.03, z(790)), (0.03, z(790)), (0.012, z(845)), (-0.012, z(845))], 0.05, 0.072)
    # Fluted column
    lathe(parts, 'silver', ((0.052, 0), (0.042, 0.008), (0.042, 0.016), (0.03, 0.028)), (0, 0, z(755)))
    lathe(parts, 'lacquer', ((0.027, 0), (0.0245, z(465) - z(730))), (0, 0, z(730)))
    for i in range(12):
        a = 2 * pi * i / 12
        beam(parts, 'black', (0.027 * cos(a), 0.027 * sin(a), z(720)), (0.0245 * cos(a), 0.0245 * sin(a), z(478)), (0.004, 0.004))
    for i, (a, low, high) in enumerate(((-1.75, 720, 620), (-1.3, 660, 540), (-2.2, 600, 500), (1.6, 710, 600))):
        x, y = 0.0285 * cos(a), 0.0285 * sin(a)
        beam(parts, 'neon', (x, y, z(low)), (x * 0.93, y * 0.93, z(high)), (0.002, 0.002), bevel=0)
        box(parts, 'neon', (0.006, 0.006, 0.006), (x * 0.93, y * 0.93, z(high)), 0.001)
    lathe(parts, 'silver', ((0.033, 0), (0.033, 0.013), (0.022, 0.02), (0.022, 0.028), (0.028, 0.034), (0.012, 0.046),
                            (0.01, 0.062)), (0, 0, z(465)))
    # Transmitter: a drum on a yoke, with its horn to the front
    head = Vector((0, 0, z(335)))
    lathe(parts, 'silver', ((0.064, 0), (0.064, 0.012)), head + Vector((0, -0.014, 0)), (0, 1, 0))
    lathe(parts, 'lacquer', ((0.055, 0), (0.06, 0.012), (0.05, 0.03)), head + Vector((0, -0.002, 0)), (0, 1, 0))
    for i in range(10):
        a = 2 * pi * i / 10
        for y, r in ((-0.016, 0.052), (0.031, 0.034)):
            beam(parts, 'silver', head + Vector((cos(a) * 0.022, y, sin(a) * 0.022)),
                 head + Vector((cos(a) * r, y, sin(a) * r)), (0.01, 0.004))
    lathe(parts, 'silver', ((0.02, 0), (0.02, 0.024), (0.012, 0.028)), head + Vector((0, 0.022, 0)), (0, 1, 0))
    horn = head + Vector((-0.012, -0.012, 0))
    lathe(parts, 'lacquer', ((0.02, 0), (0.024, 0.022), (0.036, 0.05), (0.038, 0.056)), horn, (-0.3, -1, 0))
    mouth = horn + Vector((-0.3, -1, 0)).normalized() * 0.057
    lathe(parts, 'black', ((0.031, 0), (0.031, 0.001)), mouth, (-0.3, -1, 0))
    lathe(parts, 'silver', ((0.017, 0), (0.017, 0.002)), mouth, (-0.3, -1, 0))
    # Earpiece on its hook, and the braided cord
    x = -0.085
    path(parts, 'silver', [(-0.024, 0, z(515)), (x + 0.02, 0, z(515))], [(0.008, 0.008)] * 2)
    for i in range(16):
        a, b = 2 * pi * i / 16, 2 * pi * (i + 1) / 16
        beam(parts, 'silver', (x + 0.024 * cos(a), 0.024 * sin(a), z(515)), (x + 0.024 * cos(b), 0.024 * sin(b), z(515)), (0.006, 0.006))
    lathe(parts, 'lacquer', ((0.03, 0), (0.033, 0.012), (0.03, 0.024), (0.016, 0.06), (0.016, 0.115), (0.022, 0.125), (0.008, 0.138)),
          (x, 0, z(690)))
    lathe(parts, 'silver', ((0.0335, 0), (0.0335, 0.004)), (x, 0, z(672)))
    points = [Vector(p) for p in ((x, 0, z(485)), (x - 0.028, 0, z(455)), (x - 0.055, 0.004, z(520)), (x - 0.048, 0.01, z(700)),
                                  (x - 0.07, 0.01, z(880)), (x - 0.072, 0.02, z(1025)), (x - 0.03, 0.05, z(1030)), (-0.09, 0.055, z(975)))]
    smooth = []
    for i in range(len(points) - 1):
        p0, p1, p2, p3 = (points[max(0, min(len(points) - 1, i + k))] for k in (-1, 0, 1, 2))
        for k in range(8):
            t = k / 8
            smooth.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    path(parts, 'silver', smooth + [points[-1]], [(0.0065, 0.0065)] * (len(smooth) + 1), 0)
    save(parts, 'phone.glb')


def lamp():
    """An articulated desk lamp: the jointed arm in profile, the long shade across the front."""
    parts = reset()
    s = 0.00068

    def at(px, py, y=0.0):
        return Vector(((px - 400) * s, y, (998 - py) * s))

    def trace(points, y, w=0.0022, name='neon'):
        for p, q in zip(points, points[1:]):
            beam(parts, name, at(*p, y), at(*q, y), (w, 0.002), bevel=0)

    # Base: chamfered silver rim, navy sides, walnut-dark deck
    slab(parts, 'silver', 0.27, 0.17, 0, 0.012, 0.025, (0.002, 0), steps=1)
    slab(parts, 'lacquer', 0.262, 0.162, 0.012, 0.04, 0.022, (0.002, 0), steps=1)
    slab(parts, 'silver', 0.268, 0.168, 0.04, 0.049, 0.025, (0.002, 0), steps=1)
    slab(parts, 'black', 0.235, 0.14, 0.049, 0.056, 0.02, (0.002, 0), steps=1)
    for x in (-0.085, 0.072):
        points = [(-0.035, 0.022), (-0.012, 0.022), (-0.004, 0.03), (0.02, 0.03), (0.034, 0.022)]
        for p, q in zip(points, points[1:]):
            beam(parts, 'neon', (x + p[0], -0.0825, p[1]), (x + q[0], -0.0825, q[1]), (0.0022, 0.002), bevel=0)
    for k in range(3):
        beam(parts, 'silver', (-0.045 + k * 0.012, -0.082, 0.044), (-0.02 + k * 0.012, -0.082, 0.012), (0.006, 0.003), bevel=0)
    box(parts, 'silver', (0.028, 0.008, 0.028), (0.02, -0.083, 0.026), 0.009)
    box(parts, 'silver', (0.034, 0.006, 0.022), (0.112, -0.083, 0.026))
    lathe(parts, 'silver', ((0.005, 0), (0.0035, 0.018), (0.005, 0.022)), (0.112, -0.086, 0.026), (0.25, -1, 0.4))
    # Turret and hinge
    box(parts, 'silver', (0.13, 0.11, 0.012), (-0.005, 0, 0.062), 0.003)
    prism(parts, 'lacquer', ((0.07, 0.068), (0.045, 0.115)), 4, (0, 0), 0.9)
    extrude(parts, 'silver', [(x, z) for x, z in ((-0.012, 0.112), (0.02, 0.112), (0.02, 0.085), (0.004, 0.07), (-0.012, 0.085))], -0.047, -0.036)
    box(parts, 'neon', (0.01, 0.004, 0.028), (0.004, -0.048, 0.093), 0.002)
    # Small valve beside the turret
    lathe(parts, 'silver', ((0.016, 0), (0.016, 0.014)), (-0.062, -0.02, 0.068))
    lathe(parts, 'glow', ((0.004, 0), (0.004, 0.028)), (-0.062, -0.02, 0.082))
    lathe(parts, 'glass', ((0.013, 0), (0.013, 0.034), (0.008, 0.044), (0.002, 0.048)), (-0.062, -0.02, 0.082))

    def joint(px, py, r, depth):
        for radius, d, name in ((r, depth, 'lacquer'), (r * 0.8, depth + 0.012, 'silver'), (r * 0.35, depth + 0.026, 'black'),
                                (r * 0.2, depth + 0.032, 'silver')):
            lathe(parts, name, ((radius, 0), (radius, d)), at(px, py, d / 2), (0, -1, 0), 24)

    foot, elbow, neck = (395, 765), (248, 525), (385, 370)
    for p, q in ((foot, elbow), (elbow, neck)):
        a, b = at(*p), at(*q)
        side = (b - a).normalized().cross(Vector((0, 1, 0))) * 0.015
        for y in (-0.022, 0.022):
            for off in (-side, side):
                beam(parts, 'silver', a + off + Vector((0, y, 0)), b + off + Vector((0, y, 0)), (0.009, 0.011))
            beam(parts, 'lacquer', a + Vector((0, y, 0)), b + Vector((0, y, 0)), (0.022, 0.004), bevel=0)
            for t in (0.12, 0.5, 0.88):
                c = a.lerp(b, t) + Vector((0, y, 0))
                beam(parts, 'silver', c - side, c + side, (0.012, 0.011))
    joint(*foot, 0.028, 0.07)
    joint(*elbow, 0.022, 0.065)
    joint(*neck, 0.016, 0.06)
    cord = [at(405, 750, 0.02), at(330, 690, 0.03), at(270, 600, 0.035), at(215, 530, 0.035), at(232, 470, 0.03), at(300, 420, 0.02), at(390, 385, 0.01)]
    path(parts, 'silver', cord, [(0.005, 0.005)] * len(cord), 0)
    path(parts, 'silver', [at(215, 850, 0.04), at(160, 845, 0.04), at(105, 860, 0.02), at(70, 990, 0)], [(0.006, 0.006)] * 4, 0)

    # Shade: a long faceted hood with blue glass panes and silver ribs
    def hood(name, xs, profile, bevel=0.002):
        """Sweeps a (y, height in pixels) profile between two pixel columns."""
        bm = bmesh.new()
        ends = [[bm.verts.new(at(px, py, y)) for y, py in profile] for px in xs]
        for i in range(len(profile)):
            j = (i + 1) % len(profile)
            bm.faces.new((ends[0][i], ends[0][j], ends[1][j], ends[1][i]))
        bm.faces.new(ends[0])
        bm.faces.new(ends[1][::-1])
        add(parts, name, bm, bevel)

    low = [(-0.072, 345), (-0.072, 372), (0.072, 372), (0.072, 345)]
    hood('lacquer', (280, 718), low)
    for py in (345, 370):
        hood('silver', (277, 721), [(-0.076, py - 3), (-0.076, py + 4), (0.076, py + 4), (0.076, py - 3)], 0.001)
    hood('glow', (300, 700), [(-0.06, 374), (-0.06, 379), (0.06, 379), (0.06, 374)], 0)
    roof = [(-0.066, 342), (-0.03, 238), (0.03, 238), (0.066, 342)]
    hood('lacquer', (292, 395), [(-0.07, 342), (-0.034, 230), (0.034, 230), (0.07, 342)])
    hood('crystal', (395, 690), roof, 0.003)
    hood('black', (470, 600), [(-0.03, 240), (-0.018, 212), (0.018, 212), (0.03, 240)])
    hood('lacquer', (665, 712), [(-0.064, 342), (-0.028, 262), (0.028, 262), (0.064, 342)])

    def rib(px, lean=0, w=12):
        points = [(px - lean, -0.069, 345), (px, -0.033, 234), (px, 0.033, 234), (px - lean, 0.069, 345)]
        for (x0, y0, z0), (x1, y1, z1) in zip(points, points[1:]):
            beam(parts, 'silver', at(x0, z0, y0), at(x1, z1, y1), (w * s, 0.005))

    for px in (298, 392, 660, 710):
        rib(px)
    for px in (462, 488, 514):
        rib(px, 30)
    for px in (570, 596):
        rib(px, -30)
    # The chevron badge and the glowing traces along the rim
    for dy, w in ((0, 0.008), (-22, 0.005)):
        trace([(520, 300 + dy), (560, 345 + dy), (590, 372 + dy), (640, 320 + dy)], -0.079, w, 'silver')
    for start in (285, 640):
        trace([(start, 362), (start + 20, 362), (start + 30, 355), (start + 60, 355), (start + 66, 362)], -0.0735)
    trace([(385, 362), (440, 362), (450, 354), (500, 354)], -0.0735)
    # The adjustment bar through the end of the shade
    for dz in (0, 26):
        beam(parts, 'silver', at(220, 310 + dz, -0.02), at(330, 292 + dz, -0.02), (0.008, 0.012))
    beam(parts, 'silver', at(222, 306, -0.02), at(222, 340, -0.02), (0.008, 0.012))
    joint(335, 300, 0.022, 0.155)
    save(parts, 'lamp.glb')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    trophy()
    phone()
    lamp()
