"""Render the shop miniatures with Blender 4.3 in background mode from the repository root."""
import bpy
import math as m
from pathlib import Path
from mathutils import Vector

out = Path.cwd() / "src/ui/art/tables"
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 4
scene.render.film_transparent = True
scene.render.resolution_x, scene.render.resolution_y = 544, 384
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.quality = 91
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new("Studio")
scene.world.use_nodes = True
world = scene.world.node_tree
env = world.nodes.new('ShaderNodeTexEnvironment')
env.image = bpy.data.images.load(str(Path(bpy.utils.system_resource('DATAFILES')) / 'studiolights/world/studio.exr'))
world.links.new(env.outputs[0], world.nodes['Background'].inputs[0])
world.nodes['Background'].inputs[1].default_value = .55


def aim(obj):
    obj.rotation_euler = (Vector((0, 0, .23)) - obj.location).to_track_quat('-Z', 'Y').to_euler()


bpy.ops.object.camera_add(location=(2.65, -9, 6.25))
scene.camera = bpy.context.object
scene.camera.data.type = 'ORTHO'
scene.camera.data.ortho_scale = 4.52
aim(scene.camera)
for loc, watts, width, height, color in [
    ((-3, -4, 6), 540, 4, 2, (1, .89, .75)),
    ((4, .8, 4), 410, 1, 4, (.78, .88, 1)),
    ((-2, 4, 3), 275, 4, .8, (1, .76, .48)),
    ((1, -4, .5), 110, 1, 3, (1, .85, .68)),
]:
    bpy.ops.object.light_add(type='AREA', location=loc)
    lamp = bpy.context.object
    lamp.data.shape = 'RECTANGLE'
    lamp.data.size, lamp.data.size_y = width, height
    lamp.data.energy, lamp.data.color = watts, color
    aim(lamp)


def rgb(code):
    return [pow(i / 255, 2.2) for i in bytes.fromhex(code)] + [1]


def material(color, metallic=0, rough=.32, grain=None):
    mat = bpy.data.materials.new(color)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bs = nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value = rgb(color)
    bs.inputs['Metallic'].default_value = metallic
    bs.inputs['Roughness'].default_value = rough
    if grain:
        bs.inputs['Specular IOR Level'].default_value = .045
        noise = nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 5 if grain == 'marble' else 32
        noise.inputs['Distortion'].default_value = 1.4
        ramp = nodes.new('ShaderNodeValToRGB')
        stops = ramp.color_ramp.elements
        stops[0].position, stops[0].color = .29, rgb(color)
        stops[1].position, stops[1].color = .68, rgb('e9a137' if grain == 'marble' else grain)
        if grain == 'marble':
            stops[1].position = .51
            for pos in [.493, .527]:
                stops.new(pos).color = rgb('271c22')
        links.new(noise.outputs[0], ramp.inputs[0])
        links.new(ramp.outputs[0], bs.inputs['Base Color'])
    return mat


def shape(name, vertices, faces, mat, bevel=0):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    if bevel:
        mod = obj.modifiers.new('Polish', 'BEVEL')
        mod.width, mod.segments = bevel, 4
        obj.modifiers.new('Face normals', 'WEIGHTED_NORMAL')
    return obj


def rail(radius, z, height, mat, bevel=.008, inner=0):
    def points(r, level):
        def axis(t):
            return m.copysign(abs(t) ** power, t)
        return [(r * axis(m.cos(t)), r * depth * axis(m.sin(t)), level) for t in angles]
    n = len(angles)
    verts = points(radius, z) + points(radius, z + height)
    faces = [(i, (i+1) % n, (i+1) % n+n, i+n) for i in range(n)]
    if inner:
        verts += points(inner, z + height) + points(inner, z)
        for a in (n, 2*n, 3*n):
            b = (a+n) % (4*n)
            faces.extend((a+i, a+(i+1)%n, b+(i+1)%n, b+i) for i in range(n))
    else:
        faces += [tuple(range(n-1, -1, -1)), tuple(range(n, 2*n))]
    return shape('Rail', verts, faces, mat, bevel)


def foot(x, y, profile, mat):
    for z, r, h, top in profile:
        bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=r, radius2=top, depth=h*1.68, location=(x, y, 1.68*(z+h/2)-.33))
        obj = bpy.context.object
        obj.data.materials.append(mat)
        edge = obj.modifiers.new('Rim', 'BEVEL')
        edge.width, edge.segments = .012, 3
        obj.modifiers.new('Face normals', 'WEIGHTED_NORMAL')


gold = material('fcb849', .84, .22)
brass = material('ffe099', .72, .24)
ebony = material('130f14', .22)
walnut = material('2f1009', .04, .29, 'ab4b20')
ivory = material('ffe9bf', .08)
# Profile, playing cloth, cabinet, cushion, trim, support structure.
models = [
    ('vacation', .72, .65, material('00638b', .08, .6, '13c2cc'), ivory, material('126595'), brass, 'twin'),
    ('club', 1, .73, material('005239', 0, .65, '179954'), walnut, material('55170b'), gold, 'turned'),
    ('marble', 0, .74, material('18161c', 0, .31, 'marble'), ebony, ebony, gold, 'base'),
    ('home', .53, .64, material('a66b40', 0, .6, 'e3b887'), walnut, ivory, brass, 'turned'),
    ('velvet', 1, .79, material('161827', 0, .8, '41334e'), ebony, material('521124'), brass, 'base'),
    ('photo', .63, .66, material('5d180b', .12, .36, 'a64422'), walnut, walnut, gold, 'twin'),
]
for name, power, depth, cloth, wood, cushion, trim, support in models:
    for obj in list(scene.objects):
        if obj.type == 'MESH':
            bpy.data.objects.remove(obj, do_unlink=True)
    if not power:
        angles = [(i+.5)*m.pi/4 for i in range(8)]
        power = 1
    else:
        angles = [i*m.tau/128 for i in range(128)]
    if support == 'base':
        for r,z,h,mat in [(1.21,0,.09,trim),(1.16,.08,.12,wood),(.94,.2,.1,trim),(.82,.28,.28,wood)]:
            rail(r,1.58*z-.29,1.58*h,mat,.03)
    else:
        for x in [-1.29,1.29]:
            for y in ([-.69,.69] if support == 'turned' else [-.44]):
                r = .145 if y else .29
                foot(x,y,[(.03,r,.13,r*.72),(.18,r*.72,.22,r*1.25),(.39,r*1.25,.19,r)],wood)
                foot(x,y,[(0,r,.075,r*1.05),(.15,r*.85,.055,r*.85),(.38,r*1.32,.06,r*1.32)],trim)
    rail(1.91,.5,.29,wood,.065)
    rail(1.89,.49,.054,trim,.02)
    rail(1.92,.62,.026,trim)
    rail(2,.75,.085,trim,.035)
    rail(1.986,.821,.172,cushion,.078,1.69)
    rail(1.735,.857,.067,trim,.017,1.655)
    rail(1.664,.835,.057,cloth,.01)
    for r,w in [(1.5,.018),(1.46,.008)]:
        rail(r,.892,.002,trim,0,r-w)
    # Brass suit inlay with a slender engraved oval around the centre.
    angles = [i*m.tau/96 for i in range(96)]
    power, depth = 1, 1
    rail(.49,.892,.003,trim,0,.472)
    spade = [(.022*m.sin(t)**3*16, .021*(-13*m.cos(t)+5*m.cos(2*t)+2*m.cos(3*t)+m.cos(4*t))+.018,.896) for t in angles]
    shape('Spade',spade,[tuple(range(len(spade)))],trim)
    shape('Stem',[(x,y,.897) for x,y in [(-.14,-.32),(.14,-.32),(.05,-.22),(0,.05),(-.05,-.22)]],[(0,1,2,3,4)],trim)
    scene.render.filepath = str(out / (name+'.webp'))
    bpy.ops.render.render(write_still=True)
