"""
Low-poly pilgrims for the crowd (instanced in the app), built from code in Blender.

Run:  blender --background --factory-startup --python blender/build_pilgrims.py -- [--render]
Output: blender/out/pilgrims_raw.glb (three meshes: ManIhram, WomanBlack, WomanWhite), one vertex-coloured
material so each variant is a single draw call when instanced. Front of each figure = Blender -Y
(= +Z in three.js, matching makePerson()).
"""
import bpy
import math
import os
import sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


SKIN = [lin('#c28b62'), lin('#9a6a46'), lin('#e0b08a')]
WHITE = lin('#f3f1ec')
WHITE_SH = lin('#e4e1da')
BLACK = lin('#17171a')
HIJAB_W = lin('#f6f4ef')

mat = bpy.data.materials.new('Pilgrim')
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes['Principled BSDF']
bsdf.inputs['Roughness'].default_value = 0.9
ca = nt.nodes.new('ShaderNodeVertexColor')
ca.layer_name = 'Col'
nt.links.new(ca.outputs['Color'], bsdf.inputs['Base Color'])
mat.use_backface_culling = True


class Fig:
    def __init__(self):
        self.verts, self.faces, self.cols = [], [], []

    def lathe(self, rings, color, sides=8, cx=0.0, cy=0.0, cap_bottom=True, cap_top=True):
        """rings: list of (z, rx, ry[, dy]) from bottom to top."""
        base = len(self.verts)
        for r in rings:
            z, rx, ry = r[0], r[1], r[2]
            dy = r[3] if len(r) > 3 else 0.0
            for k in range(sides):
                a = 2 * math.pi * k / sides
                self.verts.append((cx + rx * math.cos(a), cy + dy + ry * math.sin(a), z))
                self.cols.append(color)
        for j in range(len(rings) - 1):
            for k in range(sides):
                k1 = (k + 1) % sides
                a, b = base + j * sides + k, base + j * sides + k1
                c, d = base + (j + 1) * sides + k1, base + (j + 1) * sides + k
                self.faces.append((a, b, c, d))
        if cap_bottom:
            self.faces.append(tuple(base + k for k in reversed(range(sides))))
        if cap_top:
            top = base + (len(rings) - 1) * sides
            self.faces.append(tuple(top + k for k in range(sides)))

    def ellipsoid(self, c, rx, ry, rz, color, sides=8, stacks=5):
        rings = []
        for j in range(1, stacks):
            e = -math.pi / 2 + math.pi * j / stacks
            rings.append((c[2] + rz * math.sin(e), rx * math.cos(e), ry * math.cos(e)))
        base = len(self.verts)
        self.lathe(rings, color, sides, c[0], c[1], cap_bottom=False, cap_top=False)
        # poles
        bot = len(self.verts); self.verts.append((c[0], c[1], c[2] - rz)); self.cols.append(color)
        top = len(self.verts); self.verts.append((c[0], c[1], c[2] + rz)); self.cols.append(color)
        n = len(rings)
        for k in range(sides):
            k1 = (k + 1) % sides
            self.faces.append((bot, base + k1, base + k))
            self.faces.append((top, base + (n - 1) * sides + k, base + (n - 1) * sides + k1))

    def build(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.verts, [], self.faces)
        attr = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
        for i, c in enumerate(self.cols):
            attr.data[i].color = c
        me.materials.append(mat)
        for p in me.polygons:
            p.use_smooth = True
        me.validate()
        me.update()
        ob = bpy.data.objects.new(name, me)
        scene.collection.objects.link(ob)
        return ob


def legs_feet(f, skin, top=0.4):
    for x in (-0.1, 0.1):
        f.lathe([(0.04, 0.05, 0.05), (top, 0.055, 0.055)], skin, sides=6, cx=x)
        f.lathe([(0.0, 0.05, 0.11, -0.05), (0.06, 0.045, 0.09, -0.04)], skin, sides=6, cx=x)


def head(f, skin, z=1.6):
    f.lathe([(z - 0.12, 0.05, 0.05), (z - 0.04, 0.055, 0.055)], skin, sides=6, cap_bottom=False)
    f.ellipsoid((0, 0, z + 0.04), 0.1, 0.11, 0.125, skin)
    f.ellipsoid((0, -0.105, z + 0.03), 0.02, 0.025, 0.03, skin, sides=5, stacks=3)  # nose: shows facing


def man_ihram(skin):
    f = Fig()
    legs_feet(f, skin, 0.42)
    # Izar (lower cloth), slightly flared
    f.lathe([(0.34, 0.2, 0.17), (0.62, 0.215, 0.18), (0.97, 0.19, 0.15)], WHITE_SH)
    # torso wrapped in the Rida (left shoulder covered, right bare: Idtiba)
    f.lathe([(0.95, 0.19, 0.145), (1.22, 0.205, 0.145), (1.4, 0.2, 0.135), (1.46, 0.12, 0.1)], WHITE)
    f.ellipsoid((-0.17, 0.0, 1.38), 0.08, 0.075, 0.07, skin, sides=6, stacks=4)            # bare right shoulder
    f.lathe([(0.86, 0.04, 0.04), (1.36, 0.055, 0.055)], skin, sides=6, cx=-0.25)            # right arm (bare)
    f.lathe([(0.9, 0.06, 0.06), (1.4, 0.075, 0.075)], WHITE, sides=6, cx=0.25)              # left arm under the Rida
    f.ellipsoid((0.25, 0.0, 0.82), 0.04, 0.035, 0.055, skin, sides=5, stacks=3)
    f.ellipsoid((-0.25, 0.0, 0.86), 0.04, 0.035, 0.055, skin, sides=5, stacks=3)
    head(f, skin, 1.6)
    return f


def woman(dress, scarf, skin):
    f = Fig()
    legs_feet(f, dress, 0.1)
    f.lathe([(0.02, 0.25, 0.22), (0.5, 0.225, 0.18), (1.0, 0.19, 0.145), (1.3, 0.2, 0.135), (1.4, 0.15, 0.1)], dress)
    for x in (-0.23, 0.23):
        f.lathe([(0.86, 0.055, 0.055), (1.34, 0.07, 0.07)], dress, sides=6, cx=x)
        f.ellipsoid((x, 0.0, 0.82), 0.035, 0.03, 0.05, skin, sides=5, stacks=3)
    # Hijab: covers head and neck, drapes onto the shoulders
    f.lathe([(1.33, 0.2, 0.15), (1.42, 0.14, 0.12), (1.5, 0.12, 0.125), (1.62, 0.125, 0.13), (1.72, 0.08, 0.09), (1.76, 0.01, 0.01)], scarf)
    f.ellipsoid((0, -0.112, 1.585), 0.07, 0.03, 0.085, skin, sides=6, stacks=4)               # face
    return f


figs = [
    man_ihram(SKIN[0]).build('ManIhram'),
    woman(BLACK, BLACK, SKIN[2]).build('WomanBlack'),
    woman(WHITE, HIJAB_W, SKIN[1]).build('WomanWhite'),
]
for i, o in enumerate(figs):
    print(f'[pilgrims] {o.name}: {sum(len(p.vertices) - 2 for p in o.data.polygons)} tris')

if '--render' in ARGS:
    for i, o in enumerate(figs):
        o.location.x = (i - 1) * 0.8
    sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
    sun.data.energy = 3
    sun.rotation_euler = (math.radians(50), 0, math.radians(20))
    scene.collection.objects.link(sun)
    w = bpy.data.worlds.new('W'); scene.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.7, 0.85, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.6
    cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.location = (0.9, -3.6, 1.5)
    cam.rotation_euler = (Vector((0, 0, 0.9)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = 900, 700
    scene.view_settings.view_transform = 'AgX'
    scene.render.filepath = os.path.join(OUT, 'render_pilgrims.png')
    bpy.ops.render.render(write_still=True)
    for o in figs:
        o.location.x = 0
    for o in (sun, cam):
        bpy.data.objects.remove(o)

bpy.ops.export_scene.gltf(
    filepath=os.path.join(OUT, 'pilgrims_raw.glb'),
    export_format='GLB',
    export_yup=True,
    export_vertex_color='ACTIVE',
    export_cameras=False,
    export_lights=False,
)
print('[pilgrims] exported')
