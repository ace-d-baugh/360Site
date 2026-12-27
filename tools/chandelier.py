"""Builds public/models/chandelier.glb. Run: pip install bpy && python tools/chandelier.py

The origin is where it meets the ceiling; it hangs down -Z (which glTF exports as -Y).
Materials are named silver, crystal and neon, and the site swaps in its own by name.
"""
from math import cos, pi, sin
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    return m


silver = material('silver', (0.75, 0.78, 0.85))
crystal = material('crystal', (0.6, 0.75, 1.0))
neon = material('neon', (0.2, 0.84, 1.0))
parts = {silver: [], crystal: [], neon: []}


def add(name, bm, mat, bevel=0.0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if bevel:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width, mod.segments, mod.limit_method = bevel, 1, 'ANGLE'
    parts[mat].append(obj)
    return obj


def lathe(profile, mat, segments=48, bevel=0.0):
    """Revolves a list of (radius, z) points around the vertical axis."""
    bm = bmesh.new()
    rings = [[bm.verts.new((r * cos(a), r * sin(a), z)) for a in (2 * pi * i / segments for i in range(segments))]
             for r, z in profile]
    for low, high in zip(rings, rings[1:]):
        for i in range(segments):
            j = (i + 1) % segments
            bm.faces.new((low[i], low[j], high[j], high[i]))
    add('lathe', bm, mat, bevel)


def band(radius, z, width, height, mat=silver, segments=64):
    r0, r1, z0, z1 = radius - width / 2, radius + width / 2, z - height / 2, z + height / 2
    lathe([(r0, z0), (r1, z0), (r1, z1), (r0, z1), (r0, z0)], mat, segments)


def prism(angle, radius, top, length, width, depth, mat=crystal):
    """A pointed, faceted drop hanging with its flat face towards the centre."""
    out = Vector((cos(angle), sin(angle), 0))
    side = Vector((-sin(angle), cos(angle), 0))
    bm = bmesh.new()
    rows = []
    for z, w in ((top, 0.6), (top - 0.02, 1.0), (top - length + 0.04, 0.8)):
        centre = out * radius + Vector((0, 0, z))
        rows.append([bm.verts.new(centre + side * width / 2 * w), bm.verts.new(centre + out * depth / 2 * w),
                     bm.verts.new(centre - side * width / 2 * w), bm.verts.new(centre - out * depth / 2 * w)])
    tip = bm.verts.new(out * radius + Vector((0, 0, top - length)))
    for low, high in zip(rows, rows[1:]):
        for i in range(4):
            bm.faces.new((low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]))
    for i in range(4):
        bm.faces.new((rows[-1][i], rows[-1][(i + 1) % 4], tip))
    bm.faces.new(rows[0])
    add('prism', bm, mat)


def blade(angle, points, thickness, mat=silver):
    """A flat fin, drawn in (radius, z) and stood upright at the given angle."""
    out = Vector((cos(angle), sin(angle), 0))
    side = Vector((-sin(angle), cos(angle), 0)) * thickness / 2
    bm = bmesh.new()
    front = [bm.verts.new(out * r + Vector((0, 0, z)) + side) for r, z in points]
    back = [bm.verts.new(out * r + Vector((0, 0, z)) - side) for r, z in points]
    bm.faces.new(front)
    bm.faces.new(back[::-1])
    for i in range(len(points)):
        j = (i + 1) % len(points)
        bm.faces.new((front[i], back[i], back[j], front[j]))
    add('blade', bm, mat, 0.003)


# Stepped canopy against the ceiling, with a sunburst
lathe([(0.001, 0), (0.34, 0), (0.34, -0.025), (0.26, -0.025), (0.26, -0.05), (0.18, -0.05), (0.18, -0.08),
       (0.08, -0.10), (0.03, -0.11)], silver, 48, 0.004)
for i in range(24):
    a = 2 * pi * i / 24
    end = 0.64 if i % 2 == 0 else 0.5
    blade(a, [(0.34, -0.004), (end, -0.004), (end - 0.05, -0.02), (0.34, -0.03)], 0.014)
band(0.34, -0.03, 0.012, 0.008, neon)

# Fluted stem and collars
lathe([(0.03, -0.1), (0.03, -0.62)], silver, 16)
for i in range(8):
    blade(2 * pi * i / 8, [(0.02, -0.11), (0.055, -0.14), (0.055, -0.3), (0.02, -0.34)], 0.008)
for z in (-0.2, -0.34, -0.46):
    lathe([(0.03, z + 0.025), (0.065, z + 0.008), (0.065, z - 0.008), (0.03, z - 0.025)], silver, 32, 0.002)

# Three tiers, widest at the top, each a double ring with faceted drops
for radius, z, count, length, arms in ((0.74, -0.27, 60, 0.17, 12), (0.5, -0.42, 40, 0.19, 8), (0.28, -0.56, 24, 0.19, 8)):
    band(radius, z, 0.03, 0.04)
    band(radius + 0.03, z + 0.028, 0.012, 0.012)
    band(radius, z - 0.024, 0.014, 0.008, neon)
    for i in range(count):
        a = 2 * pi * i / count
        prism(a, radius, z - 0.03, length if i % 2 == 0 else length * 0.65, 0.028, 0.016)
    for i in range(arms):
        a = 2 * pi * (i + 0.5) / arms
        # Swept arm from the stem out to the ring
        blade(a, [(0.04, z + 0.14), (0.12, z + 0.07), (radius * 0.6, z + 0.025), (radius, z + 0.018),
                  (radius, z - 0.012), (radius * 0.55, z - 0.008), (0.1, z + 0.03), (0.04, z + 0.07)], 0.01)
        blade(a, [(radius + 0.02, z - 0.02), (radius + 0.045, z + 0.07), (radius + 0.03, z + 0.1),
                  (radius + 0.005, z + 0.02)], 0.012)

# Faceted globe and finial
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=2, radius=0.09)
bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, -0.7))
add('globe', bm, crystal)
for z, r in ((-0.63, 0.075), (-0.775, 0.06)):
    lathe([(0.02, z + 0.018), (r, z), (0.02, z - 0.018)], silver, 24, 0.002)
lathe([(0.02, -0.79), (0.032, -0.82), (0.001, -0.9)], silver, 16)

# One object per material keeps the draw calls low.
for mat, objects in parts.items():
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        for mod in list(obj.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
        obj.select_set(True)
    bpy.ops.object.join()
    bpy.context.view_layer.objects.active.name = mat.name

out = Path(__file__).resolve().parent.parent / 'public/models/chandelier.glb'
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_texcoords=False, export_apply=True)
print(out, out.stat().st_size)
