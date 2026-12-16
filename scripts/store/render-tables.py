"""Render the table models for the store, Skins and the pack opening.

Each 3D room's table takes its surface, rim colour, inner line and spade badge from the room the
player sees in the game (src/ui/*-table.webp), drawn as a standalone table at an angle. The flat
(2D) tables get the same model with their own felt colour.

Run with Blender's Python module and Pillow (pip install bpy pillow):
    python scripts/store/render-tables.py <out-dir> [table ...]
        writes <table>.png, the gallery picture of each 3D room's table (RGBA)
    python scripts/store/render-tables.py <out-dir> --turntable [table ...]
        writes <table>.webp, a sprite sheet of one slow turn (FRAMES frames, COLS a row);
        the first frame is the gallery angle
"""
import math
import os
import sys

import bpy  # noqa: I001 (bmesh is only importable after bpy)
import bmesh
import numpy as np
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ARGS = sys.argv[1:]
TURN = '--turntable' in ARGS
ARGS = [a for a in ARGS if a != '--turntable']
OUT = ARGS[0] if ARGS else os.path.join(ROOT, 'build', 'tables')
ONLY = ARGS[1:]
FRAMES, COLS = 30, 6      # turntable frames, and frames a row in the sheet
FRAME = (432, 288)        # size of one frame in the sheet

# Pixel boxes in the original 841 by 1870 rooms (left, top, right, bottom).
TABLES = {
    'club': dict(shape='oval', surface=(60, 640, 780, 1400), rail='padded', rim='mahogany', legs='turned',
                 leg='mahogany', foot='gold', line=None, badge=None),
    'velvet': dict(shape='oval', surface=(60, 640, 780, 1400), rail='padded', rim='mahogany', legs='turned',
                   leg='ebony', foot='gold', line=None, badge=None),
    'home': dict(shape='rounded', surface=(60, 560, 780, 1350), rail='flat', rim='oak', legs='turned',
                 leg='oak', foot=None, line='gold', badge=(421, 1615)),
    'vacation': dict(shape='rounded', surface=(60, 560, 780, 1350), rail='padded', rim='navy', legs='turned',
                     leg='white', foot='silver', line='silver', badge=(417, 1591)),
    'marble': dict(shape='rounded', surface=(120, 560, 720, 1300), rail='flat', rim='black', legs='pedestal',
                   leg='black', foot='gold', line='gold', badge=(411, 1555), stripe='gold'),
    'photo': dict(shape='rect', surface=(220, 760, 620, 1300), rail='slab', rim='mahogany', legs='pedestal',
                  leg='mahogany', foot=None, line=None, badge=None),
}
# The flat tables: a felt colour (from the swatches in table.css) on the club's wooden rail.
FLAT = dict(shape='oval', rail='padded', rim='mahogany', legs='turned', leg='mahogany', foot='gold', line=None, badge=None)
for name, felt in {'emerald': '#265545', 'navy': '#3b536c', 'burgundy': '#684148', 'slate': '#556165',
                   'royal': '#564676', 'midnight': '#252f42'}.items():
    TABLES[name] = dict(FLAT, felt=felt)
TABLES['wood'] = dict(FLAT, shape='rounded', rail='slab', legs='turned', foot=None, file='wood.webp')

L, W = 2.6, 1.3          # tabletop length and width
TOP = 0.92               # height of the playing surface
RAIL = 0.17              # rim width


def crop(room, box, name):
    """A crop of a room picture as a new Blender image (Blender stores rows bottom-up)."""
    src = bpy.data.images.load(os.path.join(ROOT, 'src', 'ui', room if '.' in room else f'{room}-table.webp'), check_existing=True)
    if box is None:
        return src
    w, h = src.size
    px = np.array(src.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1]
    l, t, r, b = box
    part = px[t:b, l:r][::-1].copy()
    img = bpy.data.images.new(name, r - l, b - t, alpha=True)
    img.pixels = part.ravel()
    img.pack()
    return img


def outline(shape, inset=0.0, n=28):
    """The tabletop outline as (x, y) points, shrunk by `inset`."""
    a, b = L / 2 - inset, W / 2 - inset
    r = {'oval': W / 2, 'rounded': W * 0.36, 'rect': 0.07}[shape] - inset
    r = max(r, 0.01)
    pts = []
    for cx, cy, start in ((a - r, b - r, 0), (-a + r, b - r, 90), (-a + r, -b + r, 180), (a - r, -b + r, 270)):
        for i in range(n + 1):
            ang = math.radians(start + 90 * i / n)
            pts.append((cx + r * math.cos(ang), cy + r * math.sin(ang)))
    return pts


def material(name, color, rough=0.4, metal=0.0, coat=0.0, image=None, box=False, scale=1.0, spec=0.5, glow=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Coat Weight'].default_value = coat
    p.inputs['Specular IOR Level'].default_value = spec
    if image is not None:
        tex = nt.nodes.new('ShaderNodeTexImage')
        tex.image = image
        tex.extension = 'MIRROR'
        if box:
            tex.projection = 'BOX'
            tex.projection_blend = 0.3
            coord = nt.nodes.new('ShaderNodeTexCoord')
            mapping = nt.nodes.new('ShaderNodeMapping')
            mapping.inputs['Scale'].default_value = (scale, scale, scale)
            nt.links.new(coord.outputs['Object'], mapping.inputs['Vector'])
            nt.links.new(mapping.outputs['Vector'], tex.inputs['Vector'])
        nt.links.new(tex.outputs['Color'], p.inputs['Base Color'])
        nt.links.new(tex.outputs['Alpha'], p.inputs['Alpha'])
        if glow:
            # A little of the room's own lighting, so the surface reads as it does in the game.
            nt.links.new(tex.outputs['Color'], p.inputs['Emission Color'])
            p.inputs['Emission Strength'].default_value = glow
    return m


def link(obj, mat):
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj) if obj.name not in bpy.context.collection.objects else None
    return obj


def prism(name, pts, z0, z1, mat, bevel=0.0):
    """An upright solid with the given outline."""
    bm = bmesh.new()
    bottom = [bm.verts.new((x, y, z0)) for x, y in pts]
    top = [bm.verts.new((x, y, z1)) for x, y in pts]
    bm.faces.new(bottom[::-1])
    bm.faces.new(top)
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        bm.faces.new((bottom[i], bottom[j], top[j], top[i]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    obj = bpy.data.objects.new(name, me)
    link(obj, mat)
    for f in me.polygons:
        f.use_smooth = True
    if bevel:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 4
        mod.limit_method = 'ANGLE'
        obj.modifiers.new('normals', 'WEIGHTED_NORMAL')
    return obj


def plane(name, pts, z, mat):
    """A flat face whose UVs span the outline's bounding box, for the room's surface picture."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z)) for x, y in pts]
    face = bm.faces.new(vs)
    uv = bm.loops.layers.uv.new()
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    for loop in face.loops:
        x, y, _ = loop.vert.co
        loop[uv].uv = ((x - min(xs)) / (max(xs) - min(xs)), (y - min(ys)) / (max(ys) - min(ys)))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    obj = bpy.data.objects.new(name, me)
    return link(obj, mat)


def ring(name, outer, inner, z, mat):
    bm = bmesh.new()
    o = [bm.verts.new((x, y, z)) for x, y in outer]
    i = [bm.verts.new((x, y, z)) for x, y in inner]
    for k in range(len(o)):
        j = (k + 1) % len(o)
        bm.faces.new((o[k], o[j], i[j], i[k]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    return link(bpy.data.objects.new(name, me), mat)


def tube(name, pts, z, radius, mat, squash=0.6):
    """A padded rail: a round profile swept along the outline, flattened."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for p, (x, y) in zip(sp.points, pts):
        p.co = (x, y, z / squash, 1)
    sp.use_cyclic_u = True
    cu.bevel_depth = radius
    cu.bevel_resolution = 6
    cu.use_fill_caps = False
    obj = bpy.data.objects.new(name, cu)
    obj.scale.z = squash
    obj.data.materials.append(mat)
    bpy.context.collection.objects.link(obj)
    return obj


def lathe(name, profile, mat, at):
    """A turned leg or column from (radius, height) pairs."""
    bm = bmesh.new()
    seg = 32
    rings = []
    for r, h in profile:
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), h)) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            j = (k + 1) % seg
            bm.faces.new((a[k], a[j], b[j], b[k]))
    bm.faces.new(rings[-1])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    for f in me.polygons:
        f.use_smooth = True
    obj = bpy.data.objects.new(name, me)
    obj.location = at
    return link(obj, mat)


def box(name, size, at, mat, bevel=0.015):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
    obj.data.materials.append(mat)
    mod = obj.modifiers.new('bevel', 'BEVEL')
    mod.width = bevel
    mod.segments = 3
    return obj


def build(key, spec):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 96
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = 900, 600
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'Medium High Contrast'

    surface = crop(spec.get('file', key), spec.get('surface'), key + '-surface') if 'felt' not in spec else None
    wood = crop('photo', (220, 760, 620, 1300), 'mahogany')
    oak = crop('home', (0, 1690, 330, 1770), 'oak')
    mats = {
        'mahogany': material('mahogany', (0.3, 0.1, 0.05), 0.3, coat=0.6, image=wood, box=True, scale=1.6),
        'ebony': material('ebony', (0.025, 0.018, 0.014), 0.25, coat=0.8),
        'oak': material('oak', (0.55, 0.32, 0.13), 0.4, coat=0.12, image=oak, box=True, scale=1.2),
        'navy': material('navy', (0.025, 0.06, 0.13), 0.45, coat=0.3),
        'black': material('black', (0.012, 0.012, 0.012), 0.18, coat=1.0),
        'white': material('white', (0.82, 0.8, 0.76), 0.3, coat=0.6),
        'gold': material('gold', (0.95, 0.68, 0.32), 0.22, metal=1.0),
        'silver': material('silver', (0.86, 0.87, 0.9), 0.18, metal=1.0),
    }
    hard = key in ('marble', 'photo', 'wood')
    if surface is None:
        rgb = [int(spec['felt'][i:i + 2], 16) / 255 for i in (1, 3, 5)]
        felt = material('surface', tuple(c ** 2.2 for c in rgb), 1.0, spec=0.05)
    else:
        felt = material('surface', (1, 1, 1), 0.35 if hard else 1.0, coat=0.15 if hard else 0.0,
                        image=surface, spec=0.25 if hard else 0.05, glow=0.35)
    rim = mats[spec['rim']]
    leg = mats[spec['leg']]
    foot = mats[spec['foot']] if spec['foot'] else leg

    shape = spec['shape']
    # The apron under the top and the playing surface.
    prism('apron', outline(shape, 0.03), TOP - 0.13, TOP - 0.01, rim if spec['rail'] != 'padded' or key == 'vacation' else mats['mahogany'], bevel=0.02)
    if spec['rail'] == 'padded':
        inner = outline(shape, RAIL)
        plane('surface', inner, TOP, felt)
        ring('deck', outline(shape, 0.02), inner, TOP - 0.005, rim)
        tube('rail', outline(shape, RAIL / 2), TOP + 0.02, RAIL / 2 + 0.01, rim, squash=0.55)
    elif spec['rail'] == 'flat':
        prism('rim', outline(shape), TOP - 0.02, TOP + 0.02, rim, bevel=0.018)
        plane('surface', outline(shape, RAIL * 0.75), TOP + 0.0215, felt)
    else:
        prism('slab', outline(shape), TOP - 0.06, TOP + 0.02, felt, bevel=0.025)
        plane('surface', outline(shape, 0.03), TOP + 0.0205, felt)
    if spec['line']:
        inset = RAIL + 0.07 if spec['rail'] == 'padded' else RAIL * 0.75 + 0.06
        ring('line', outline(shape, inset), outline(shape, inset + 0.012), TOP + 0.025, mats[spec['line']])
    if spec.get('stripe'):
        prism('stripe', outline(shape, -0.002), TOP - 0.065, TOP - 0.05, mats[spec['stripe']])

    if spec['badge']:
        x, y = spec['badge']
        img = crop(key, (x - 60, y - 52, x + 60, y + 52), key + '-badge')
        badge = material('badge', (1, 1, 1), 0.3, image=img)
        bm = bmesh.new()
        hw, hh = 0.11, 0.095
        vs = [bm.verts.new(v) for v in ((-hw, 0, -hh), (hw, 0, -hh), (hw, 0, hh), (-hw, 0, hh))]
        f = bm.faces.new(vs)
        uv = bm.loops.layers.uv.new()
        for loop, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
            loop[uv].uv = c
        me = bpy.data.meshes.new('badge')
        bm.to_mesh(me)
        ob = bpy.data.objects.new('badge', me)
        ob.location = (0, -W / 2 + 0.025, TOP - 0.07)
        link(ob, badge)

    # Legs, after the reference drawings: turned legs with a stretcher, or two pedestals.
    if spec['legs'] == 'turned':
        prof = [(r * 1.3, h * TOP / 0.78) for r, h in ((0.05, 0.0), (0.06, 0.03), (0.06, 0.07), (0.045, 0.09), (0.04, 0.16),
                (0.055, 0.2), (0.04, 0.24), (0.035, 0.4), (0.05, 0.47), (0.06, 0.52), (0.045, 0.56), (0.05, 0.6), (0.06, 0.62))]
        prof.append((0.075, TOP - 0.12))
        for sx in (-1, 1):
            for sy in (-1, 1):
                at = (sx * (L / 2 - 0.38), sy * (W / 2 - 0.2), 0)
                lathe('leg', prof, leg, at)
                if spec['foot']:
                    lathe('foot', [(0.055, 0.0), (0.062, 0.01), (0.062, 0.06), (0.05, 0.075)], foot, at)
            box('end', (0.06, W - 0.4, 0.06), (sx * (L / 2 - 0.38), 0, 0.24), leg)
        box('stretcher', (L - 0.76, 0.06, 0.06), (0, 0, 0.24), leg)
    else:
        col = [(r, h * TOP / 0.78) for r, h in ((0.16, 0.12), (0.18, 0.16), (0.16, 0.2), (0.12, 0.24), (0.16, 0.34),
               (0.19, 0.44), (0.17, 0.52), (0.1, 0.58), (0.09, 0.62), (0.13, 0.64))]
        col.append((0.14, TOP - 0.12))
        for sx in (-1, 1):
            at = (sx * 0.72, 0, 0)
            lathe('pedestal', col, leg, at)
            if spec['foot']:
                lathe('ring', [(0.175, 0.6), (0.19, 0.615), (0.175, 0.63)], foot, at)
            box('base', (0.16, W * 0.82, 0.1), (sx * 0.72, 0, 0.07), leg, bevel=0.04)
            for sy in (-1, 1):
                box('toe', (0.2, 0.16, 0.07), (sx * 0.72, sy * W * 0.4, 0.035), foot, bevel=0.03)
        box('beam', (1.44, 0.09, 0.09), (0, 0, 0.3), leg, bevel=0.025)

    # Camera from the front left, a little above, as in the reference.
    cam = bpy.data.cameras.new('cam')
    cam.lens = 85
    cam_ob = bpy.data.objects.new('cam', cam)
    scene.collection.objects.link(cam_ob)
    cam_ob.location = (-3.6, -6.4, 4.7)
    target = Vector((0, 0, 0.5))
    cam_ob.rotation_euler = (target - cam_ob.location).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam_ob

    def area(name, loc, energy, size):
        light = bpy.data.lights.new(name, 'AREA')
        light.energy = energy
        light.size = size
        ob = bpy.data.objects.new(name, light)
        ob.location = loc
        ob.rotation_euler = (Vector((0, 0, 0.6)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(ob)
    area('key', (-3, -3.5, 4.5), 520, 3)
    area('fill', (4, -4, 2.5), 160, 4)
    area('rim', (2, 4.5, 1.4), 140, 2)
    world = bpy.data.worlds.new('world')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.25
    scene.world = world

    if not TURN:
        scene.render.filepath = os.path.join(OUT, key + '.png')
        bpy.ops.render.render(write_still=True)
        return
    # One slow turn: every part of the table on a pivot, the camera and lights still.
    pivot = bpy.data.objects.new('pivot', None)
    scene.collection.objects.link(pivot)
    for ob in scene.objects:
        if ob.type in ('MESH', 'CURVE') and ob.parent is None:
            ob.parent = pivot
    scene.cycles.samples = 40
    scene.render.resolution_x, scene.render.resolution_y = 720, 480
    frames = []
    for i in range(FRAMES):
        pivot.rotation_euler.z = 2 * math.pi * i / FRAMES
        scene.render.filepath = os.path.join(OUT, f'{key}-{i:02d}.png')
        bpy.ops.render.render(write_still=True)
        frames.append(scene.render.filepath)
    sheet(key, frames)


def sheet(key, frames):
    """Crops every frame to the box that holds the table at all angles and lays them out in a grid."""
    from PIL import Image
    images = [Image.open(f) for f in frames]
    box = images[0].getbbox()
    for im in images[1:]:
        b = im.getbbox()
        box = (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    w, h = FRAME
    # Keep the frame's proportions around the union box so the table does not move between frames.
    cx, cy = (box[0] + box[2]) / 2, (box[1] + box[3]) / 2
    bw = max(box[2] - box[0], (box[3] - box[1]) * w / h) + 8
    bh = bw * h / w
    rows = -(-len(images) // COLS)
    out = Image.new('RGBA', (w * COLS, h * rows))
    for i, im in enumerate(images):
        part = im.crop((round(cx - bw / 2), round(cy - bh / 2), round(cx + bw / 2), round(cy + bh / 2)))
        out.paste(part.resize((w, h), Image.LANCZOS), ((i % COLS) * w, (i // COLS) * h))
    out.save(os.path.join(OUT, key + '.webp'), quality=72, method=6)
    for f in frames:
        os.remove(f)


os.makedirs(OUT, exist_ok=True)
for key, spec in TABLES.items():
    if (not ONLY and (TURN or 'felt' not in spec and 'file' not in spec)) or key in ONLY:
        build(key, spec)
        print('rendered', key)
