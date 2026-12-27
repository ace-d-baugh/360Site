"""Builds public/models/pillar.glb, fireplace.glb, door.glb and window.glb. Run: pip install bpy && python tools/architecture.py

Each stands on its origin with its front towards -Y (+Z in glTF); the back of the fireplace and door is at y = 0.
"""
from math import cos, pi, sin

from furniture import OUT, add, beam, bmesh, box, prism, reset, save


def pillar():
    parts = reset()
    # Stepped base and capital
    for z0, up in ((0.0, 1), (3.6, -1)):
        for i, (w, name) in enumerate(((0.46, 'black'), (0.41, 'silver'), (0.36, 'lacquer'), (0.31, 'silver'))):
            h = (0.09, 0.03, 0.09, 0.025)[i]
            z = z0 + up * (sum((0.09, 0.03, 0.09, 0.025)[:i]) + h / 2)
            box(parts, name, (w, w, h), (0, 0, z), 0.008)
    prism(parts, 'lacquer', ((0.135, 0.23), (0.125, 3.37)), 24, bevel=0)
    for i in range(16):
        a = 2 * pi * i / 16
        prism(parts, 'silver', ((0.014, 0.42), (0.012, 3.0)), 6, (0.135 * cos(a), 0.135 * sin(a)), bevel=0)
        # Pointed leaves fanning out under the capital and above the base
        for z, tip in ((3.0, 3.3 if i % 2 == 0 else 3.2), (0.42, 0.28)):
            prism(parts, 'silver', ((0.022, z), (0.002, tip)), 4, (0.14 * cos(a), 0.14 * sin(a)), bevel=0)
    for z in (0.25, 0.40, 3.02, 3.33):
        prism(parts, 'silver', ((0.155, z), (0.155, z + 0.025)), 24)
    for z in (0.33, 3.31):
        prism(parts, 'neon', ((0.142, z), (0.142, z + 0.012)), 24, bevel=0)
    save(parts, 'pillar.glb')


def front(parts, name, size, x, z, y, bevel=0.005, tilt=0.0):
    """A box given by its width, height and depth, sitting against the wall and reaching out to y."""
    w, h = size
    box(parts, name, (w, y, h), (x, -y / 2, z), bevel, tilt)


def fireplace():
    parts = reset()
    box(parts, 'black', (2.4, 0.8, 0.05), (0, -0.4, 0.025), 0.01)
    box(parts, 'silver', (2.26, 0.72, 0.012), (0, -0.36, 0.056))
    box(parts, 'black', (2.14, 0.66, 0.03), (0, -0.33, 0.07))
    front(parts, 'black', (1.2, 0.95), 0, 0.56, 0.03, 0)
    for i in range(5):  # chevrons on the fire back
        for side in (-1, 1):
            box(parts, 'lacquer', (0.5, 0.012, 0.018), (side * 0.22, -0.036, 0.36 + i * 0.14), 0, side * 0.42)
    for side in (-1, 1):
        # Three receding steps of jamb, each with its own silver edge
        for i, (w, h, y) in enumerate(((0.20, 1.20, 0.42), (0.16, 1.11, 0.34), (0.12, 1.03, 0.26))):
            x = side * (0.93 - i * 0.16)
            front(parts, 'lacquer', (w, h), x, 0.085 + h / 2, y, 0.012)
            front(parts, 'silver', (w + 0.02, 0.028), x, 0.085 + h, y + 0.012)
            front(parts, 'silver', (w + 0.02, 0.06), x, 0.115, y + 0.012)
        for dx in (-0.05, 0, 0.05):
            box(parts, 'silver', (0.018, 0.016, 0.92), (side * 0.93 + dx, -0.425, 0.66))
        for i in range(3):  # stepped corbels in the corners of the opening
            front(parts, 'silver', (0.14 - i * 0.04, 0.035), side * (0.55 - (0.14 - i * 0.04) / 2), 1.015 - i * 0.035, 0.22)
    front(parts, 'lacquer', (1.14, 0.17), 0, 1.12, 0.30, 0.01)
    front(parts, 'neon', (1.08, 0.008), 0, 1.045, 0.31, 0)
    for i in range(11):  # sunburst keystone
        a = pi * (i + 0.5) / 11
        r = 0.19 if i % 2 == 0 else 0.14
        box(parts, 'silver', (0.014, 0.014, r), (cos(a) * r / 2, -0.312, 1.065 + sin(a) * r * 0.75 / 2), 0, pi / 2 - a)
    prism(parts, 'neon', ((0.035, 1.05), (0.035, 1.075)), 16, (0, -0.31))
    # Stepped mantle; its top is 1.36 above the floor
    front(parts, 'silver', (2.1, 0.03), 0, 1.245, 0.44)
    front(parts, 'lacquer', (2.2, 0.05), 0, 1.285, 0.47, 0.008)
    front(parts, 'black', (2.32, 0.05), 0, 1.335, 0.52, 0.012)
    front(parts, 'silver', (2.33, 0.012), 0, 1.311, 0.525)
    # Grate
    for i in range(9):
        x = -0.36 + i * 0.09
        h = 0.14 + 0.07 * (1 - abs(i - 4) / 4)
        box(parts, 'silver', (0.016, 0.016, h), (x, -0.36, 0.085 + h / 2))
        prism(parts, 'silver', ((0.018, 0.085 + h), (0.002, 0.125 + h)), 4, (x, -0.36))
    box(parts, 'silver', (0.82, 0.02, 0.022), (0, -0.36, 0.14))
    save(parts, 'fireplace.glb')


def door():
    parts = reset()
    # Portal of nested, stepped frames
    for i, (half, top, y) in enumerate(((0.70, 2.48, 0.07), (0.63, 2.42, 0.10), (0.57, 2.37, 0.13))):
        name = 'lacquer' if i == 1 else 'silver'
        for side in (-1, 1):
            front(parts, name, (0.055, top), side * half, top / 2, y)
            front(parts, 'black', (0.11, 0.16), side * half, 0.08, y + 0.015)
        front(parts, name, (half * 2 + 0.055, 0.06), 0, top, y)
    for i, (w, h) in enumerate(((1.20, 0.11), (0.82, 0.10), (0.46, 0.09))):
        z = 2.51 + sum((0.11, 0.10, 0.09)[:i])
        front(parts, 'lacquer', (w, h), 0, z + h / 2, 0.09, 0.01)
        front(parts, 'silver', (w + 0.03, 0.02), 0, z + h, 0.105)
    for i in range(11):
        a = pi * (i + 0.5) / 11
        r = 0.24 if i % 2 == 0 else 0.17
        box(parts, 'silver', (0.018, 0.02, r), (cos(a) * r / 2, -0.11, 2.53 + sin(a) * r / 2), 0, pi / 2 - a)
    prism(parts, 'neon', ((0.05, 2.52), (0.05, 2.55)), 16, (0, -0.11))
    # Transom for the sign
    front(parts, 'black', (1.06, 0.2), 0, 2.22, 0.05)
    front(parts, 'silver', (1.08, 0.025), 0, 2.11, 0.075)
    for side in (-1, 1):
        x = side * 0.265
        front(parts, 'lacquer', (0.515, 2.08), x, 1.05, 0.055, 0.008)
        front(parts, 'silver', (0.46, 0.014), x, 0.16, 0.064, 0)
        for dx in (-0.23, 0.23):
            front(parts, 'silver', (0.012, 1.88), x + dx, 1.09, 0.064, 0)
        front(parts, 'silver', (0.46, 0.014), x, 2.03, 0.064, 0)
        # Stacked chevrons, a half sunburst rising from the middle seam, and a long handle
        for i in range(4):
            box(parts, 'silver', (0.27, 0.012, 0.018), (x, -0.062, 0.32 + i * 0.11), 0, -side * 0.55)
        for i in range(6):
            a = pi / 2 * (i + 0.5) / 6
            r = 0.44 if i % 2 == 0 else 0.33
            box(parts, 'silver', (0.012, 0.012, r), (side * (0.015 + cos(a) * r / 2), -0.062, 1.42 + sin(a) * r / 2), 0, side * (pi / 2 - a))
        box(parts, 'silver', (0.028, 0.035, 0.52), (side * 0.075, -0.095, 1.06), 0.01)
        for z in (0.82, 1.30):
            box(parts, 'black', (0.055, 0.05, 0.05), (side * 0.075, -0.075, z), 0.008)
        front(parts, 'neon', (0.008, 2.02), side * 0.535, 1.04, 0.066, 0)
    save(parts, 'door.glb')


def window():
    """The frame of a 4 x 2.1 window, with its origin at the middle of the glass."""
    parts = reset()

    def rect(name, w, h, x, z, y, bevel=0.004):
        front(parts, name, (w, h), x, z, y, bevel)

    # Nested, stepped surround
    for i, (name, t, y) in enumerate((('silver', 0.025, 0.07), ('lacquer', 0.07, 0.10), ('silver', 0.022, 0.125))):
        out = sum((0.025, 0.07, 0.022)[:i])
        for side in (-1, 1):
            rect(name, t, 2.1 + 2 * (out + t), side * (2.0 + out + t / 2), 0, y)
            rect(name, 4.0 + 2 * out, t, 0, side * (1.05 + out + t / 2), y)

    # Stepped corners cutting into the glass
    for sx in (-1, 1):
        for sz in (-1, 1):
            for i, (w, h) in enumerate(((0.30, 0.05), (0.19, 0.11), (0.09, 0.19))):
                rect('lacquer', w, h, sx * (2.0 - w / 2), sz * (1.05 - h / 2), 0.085 - i * 0.004, 0.002)
            steps = ((0.30, 0.0), (0.30, 0.05), (0.19, 0.05), (0.19, 0.11), (0.09, 0.11), (0.09, 0.19), (0.0, 0.19))
            for (ax, az), (bx, bz) in zip(steps, steps[1:]):
                beam(parts, 'silver', (sx * (2.0 - ax), -0.09, sz * (1.05 - az)), (sx * (2.0 - bx), -0.09, sz * (1.05 - bz)),
                     (0.014, 0.012), bevel=0)

    # Slim mullions and a high transom, with a diamond where they cross
    for x in (-0.68, 0.68):
        rect('lacquer', 0.07, 2.1, x, 0, 0.075)
        for dx in (-0.035, 0.035):
            rect('silver', 0.012, 2.1, x + dx, 0, 0.09, 0.002)
    rect('lacquer', 4.0, 0.035, 0, 0.66, 0.07)
    for dz in (-0.02, 0.02):
        rect('silver', 4.0, 0.01, 0, 0.66 + dz, 0.082, 0.002)
    for x in (-0.68, 0.68):
        box(parts, 'silver', (0.09, 0.03, 0.09), (x, -0.095, 0.66), 0.006, pi / 4)
        box(parts, 'neon', (0.028, 0.008, 0.028), (x, -0.114, 0.66), 0.002, pi / 4)
    # Shallow chevrons in the upper lights
    for cx, half in ((-1.34, 0.6), (0.0, 0.6), (1.34, 0.6)):
        for rise, drop in ((0.0, 0.2), (0.07, 0.2)):
            for side in (-1, 1):
                beam(parts, 'silver', (cx + side * half, -0.06, 0.79 + rise), (cx, -0.06, 0.79 + drop + rise), (0.012, 0.01), bevel=0)

    # Pilasters
    for side in (-1, 1):
        x = side * 2.24
        rect('lacquer', 0.17, 2.36, x, -0.02, 0.09, 0.01)
        for dx in (-0.045, 0, 0.045):
            rect('silver', 0.016, 2.06, x + dx, -0.04, 0.105, 0.002)
        for z, way in ((1.19, 1), (-1.19, -1)):
            for i, w in enumerate((0.23, 0.18, 0.12)):
                rect('silver' if i != 1 else 'black', w, 0.04, x, z + way * i * 0.04, 0.13 - i * 0.01)
        rect('neon', 0.008, 1.9, side * 2.15, -0.02, 0.095, 0)

    # Deep sill over a fluted apron
    rect('silver', 4.58, 0.022, 0, -1.185, 0.17)
    rect('black', 4.66, 0.05, 0, -1.221, 0.19, 0.012)
    rect('silver', 4.54, 0.018, 0, -1.255, 0.16)
    rect('lacquer', 4.3, 0.12, 0, -1.324, 0.07)
    for i in range(-50, 51):
        if abs(i) > 4:
            rect('silver', 0.012, 0.085, i * 0.041, -1.322, 0.082, 0.002)
    box(parts, 'silver', (0.13, 0.02, 0.13), (0, -0.085, -1.324), 0.01, pi / 4)
    box(parts, 'neon', (0.04, 0.008, 0.04), (0, -0.098, -1.324), 0.003, pi / 4)

    # Header with a stepped keystone
    rect('lacquer', 4.66, 0.1, 0, 1.23, 0.11, 0.01)
    for z in (1.178, 1.282):
        rect('silver', 4.68, 0.014, 0, z, 0.125)
    rect('neon', 3.8, 0.007, 0, 1.23, 0.117, 0)
    for i, (w, h) in enumerate(((1.5, 0.07), (1.0, 0.065), (0.52, 0.06))):
        z = 1.29 + sum((0.07, 0.065, 0.06)[:i])
        rect('lacquer', w, h, 0, z + h / 2, 0.10 - i * 0.008)
        rect('silver', w + 0.03, 0.014, 0, z + h, 0.115 - i * 0.008)
    box(parts, 'silver', (0.11, 0.02, 0.11), (0, -0.13, 1.25), 0.01, pi / 4)
    box(parts, 'neon', (0.034, 0.008, 0.034), (0, -0.142, 1.25), 0.002, pi / 4)
    save(parts, 'window.glb')


OUT.mkdir(parents=True, exist_ok=True)
window()
pillar()
fireplace()
door()
