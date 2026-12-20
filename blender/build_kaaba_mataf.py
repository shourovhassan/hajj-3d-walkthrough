"""
Kaaba + Mataf pilot - built entirely from code in Blender (no purchased / AI-generated assets).

Run:
  blender --background --factory-startup --python blender/build_kaaba_mataf.py -- [--render] [--export]

Frame (matches the web app): Blender +X = east, +Y = north, +Z = up.
glTF export (+Y up) maps Blender +Y (north) to three.js -Z, which is the app's "north".

Reference measurements (Saudipedia / General Presidency of the Two Holy Mosques, Wikipedia, Saudi Gazette):
  Kaaba sides (corner to corner): Black Stone->Iraqi (door face) 11.68 m, Iraqi->Shami (Hijr face) 9.90 m,
  Shami->Yemeni 12.04 m, Yemeni->Black Stone 10.18 m; height ~13.1 m; door ~2.13 m above the floor;
  Hizam ~0.95 m wide at ~2/3 of the height; Hijr Ismail wall ~1.31 m high, middle ~8.44 m from the Kaaba wall;
  during the Hajj season the Kiswa is raised ~3 m and the exposed part wrapped in a ~2.5 m white cotton band.
"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
TEX = os.path.join(HERE, 'textures')
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

# ----------------------------------------------------------------------------------------------
# scene reset
# ----------------------------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'


def collection(name, parent=None):
    col = bpy.data.collections.new(name)
    (parent or scene.collection).children.link(col)
    return col


COL_KAABA = collection('Kaaba')
COL_MATAF = collection('Mataf')
COL_ARCADE = collection('Arcade')
COL_SKY = collection('Skyline')

# ----------------------------------------------------------------------------------------------
# materials
# ----------------------------------------------------------------------------------------------
_images = {}


def image(name, non_color=False):
    if name not in _images:
        img = bpy.data.images.load(os.path.join(TEX, name + '.png'))
        if non_color:
            img.colorspace_settings.name = 'Non-Color'
        _images[name] = img
    return _images[name]


def material(name, color=(1, 1, 1), rough=0.8, metal=0.0, tex=None, mr_tex=None, alpha=1.0, emission=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if tex:
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = image(tex)
        n.location = (-500, 250)
        nt.links.new(n.outputs['Color'], bsdf.inputs['Base Color'])
    if mr_tex:
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = image(mr_tex, non_color=True)
        n.location = (-700, -100)
        sep = nt.nodes.new('ShaderNodeSeparateColor')
        sep.location = (-400, -100)
        nt.links.new(n.outputs['Color'], sep.inputs['Color'])
        nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
        nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
    if alpha < 1:
        bsdf.inputs['Alpha'].default_value = alpha
        m.surface_render_method = 'BLENDED'
    if emission:
        bsdf.inputs['Emission Color'].default_value = (*emission, 1)
        bsdf.inputs['Emission Strength'].default_value = 1.0
    m.diffuse_color = (*color, alpha)
    m.use_backface_culling = alpha >= 1  # single-sided in glTF (cheaper); glass stays double-sided
    return m


def srgb(h):
    """hex -> linear rgb tuple"""
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


M = {
    'kiswa': material('Kiswa', srgb('#ffffff'), rough=0.72, tex='kiswa_body'),
    'kiswa_gold': material('KiswaGold', srgb('#ffffff'), tex='kiswa_atlas', mr_tex='kiswa_atlas_mr'),
    'ihram': material('IhramCotton', srgb('#f1eee6'), rough=0.92),
    'granite': material('KaabaGranite', srgb('#4a4643'), rough=0.55),
    'shadharwan': material('Shadharwan', srgb('#ffffff'), rough=0.3, tex='marble_grey'),
    'marble': material('MatafMarble', srgb('#ffffff'), rough=0.22, tex='marble'),
    'gold': material('Gold', srgb('#d9ad48'), rough=0.28, metal=1.0),
    'silver': material('Silver', srgb('#e4e4e2'), rough=0.38, metal=1.0),
    'black_stone': material('BlackStone', srgb('#1c1412'), rough=0.35),
    'glass': material('MaqamGlass', srgb('#dff3ff'), rough=0.05, alpha=0.35),
    'stone': material('ArcadeStone', srgb('#ffffff'), rough=0.75, tex='stone'),
    'white_stone': material('ArcadeMarble', srgb('#ffffff'), rough=0.45, tex='marble_grey'),
    'lead': material('DomeLead', srgb('#8d9196'), rough=0.6, metal=0.3),
    'roof': material('KaabaRoof', srgb('#bdb7ad'), rough=0.6),
}

# ----------------------------------------------------------------------------------------------
# mesh helpers
# ----------------------------------------------------------------------------------------------


class MeshBuilder:
    """Collect quads/tris with per-corner UVs and per-face material, then build one object."""

    def __init__(self):
        self.verts, self.faces, self.uvs, self.mats = [], [], [], []
        self.mat_list = []

    def _mi(self, mat):
        if mat not in self.mat_list:
            self.mat_list.append(mat)
        return self.mat_list.index(mat)

    def face(self, pts, uvs, mat):
        base = len(self.verts)
        self.verts.extend([tuple(p) for p in pts])
        self.faces.append(tuple(range(base, base + len(pts))))
        self.uvs.append([tuple(u) for u in uvs])
        self.mats.append(self._mi(mat))

    def quad(self, a, b, c, d, uva, uvb, uvc, uvd, mat):
        self.face([a, b, c, d], [uva, uvb, uvc, uvd], mat)

    def build(self, name, col, smooth=False, merge=True):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.verts, [], self.faces)
        uv = me.uv_layers.new(name='UVMap')
        li = 0
        for fi, poly in enumerate(me.polygons):
            for k, loop in enumerate(poly.loop_indices):
                uv.data[loop].uv = self.uvs[fi][k]
            poly.material_index = self.mats[fi]
            poly.use_smooth = smooth
        for m in self.mat_list:
            me.materials.append(m)
        if merge:
            bm = bmesh.new()
            bm.from_mesh(me)
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
            bm.to_mesh(me)
            bm.free()
        me.validate()
        ob = bpy.data.objects.new(name, me)
        col.objects.link(ob)
        return ob


def v2(x, y):
    return Vector((x, y))


def offset_poly(poly, d):
    """Mitered outward offset of a CCW polygon (list of Vector2)."""
    n = len(poly)
    out = []
    for i in range(n):
        p0, p1, p2 = poly[i - 1], poly[i], poly[(i + 1) % n]
        e0 = (p1 - p0).normalized()
        e1 = (p2 - p1).normalized()
        n0 = v2(e0.y, -e0.x)
        n1 = v2(e1.y, -e1.x)
        bis = (n0 + n1).normalized()
        out.append(p1 + bis * (d / max(0.2, bis.dot(n0))))
    return out


def P3(p2, z):
    return Vector((p2.x, p2.y, z))


# ----------------------------------------------------------------------------------------------
# Kaaba footprint from the four measured sides
# ----------------------------------------------------------------------------------------------
L_DOOR, L_HIJR, L_WEST, L_SOUTH = 11.68, 9.90, 12.04, 10.18
H = 13.1
s2 = math.sqrt(0.5)
B = v2(0, 0)                                # Black Stone corner (east)
Nc = B + v2(-s2, s2) * L_DOOR               # Iraqi corner (north) - door face B->N
Yc = B + v2(-s2, -s2) * L_SOUTH             # Yemeni corner (south)
# Shami corner: |W-N| = L_HIJR, |W-Y| = L_WEST (circle intersection, take the western solution)
d = (Yc - Nc).length
a = (L_HIJR ** 2 - L_WEST ** 2 + d ** 2) / (2 * d)
h = math.sqrt(max(0.0, L_HIJR ** 2 - a ** 2))
mid = Nc + (Yc - Nc) * (a / d)
perp = v2(-(Yc - Nc).y, (Yc - Nc).x).normalized()
cand = [mid + perp * h, mid - perp * h]
Wc = min(cand, key=lambda p: p.x)
poly = [B, Nc, Wc, Yc]                      # CCW: east, north, west, south
# centre on the centroid and rotate so the Black Stone corner points due east (app: theta = 0)
cen = sum(poly, v2(0, 0)) / 4
poly = [p - cen for p in poly]
rot = -math.atan2(poly[0].y, poly[0].x)
R2 = Matrix.Rotation(rot, 2)
KAABA = [R2 @ p for p in poly]
FACE_NAMES = ['DoorFace_NE', 'HijrFace_NW', 'Face_SW', 'Face_SE']


def face_frame(i, off=0.0):
    p0, p1 = KAABA[i], KAABA[(i + 1) % 4]
    t = (p1 - p0).normalized()
    n = v2(t.y, -t.x)
    return p0, p1, t, n, (p1 - p0).length


def build_kaaba():
    mb = MeshBuilder()
    core = KAABA
    # ---- Shadharwan: sloped marble plinth (0 -> 0.30 m) ----
    sh_out = offset_poly(core, 0.45)
    per = 0
    for i in range(4):
        a0, a1 = core[i], core[(i + 1) % 4]
        b0, b1 = sh_out[i], sh_out[(i + 1) % 4]
        L = (a1 - a0).length
        mb.quad(P3(b0, 0), P3(b1, 0), P3(a1, 0.30), P3(a0, 0.30),
                (per, 0), (per + L, 0), (per + L, 0.5), (per, 0.5), M['shadharwan'])
        per += L
    # ---- core walls (granite, visible where the white band is trimmed) ----
    per = 0
    for i in range(4):
        a0, a1 = core[i], core[(i + 1) % 4]
        L = (a1 - a0).length
        mb.quad(P3(a0, 0.30), P3(a1, 0.30), P3(a1, H), P3(a0, H),
                (per / 3, 0.1), ((per + L) / 3, 0.1), ((per + L) / 3, H / 3), (per / 3, H / 3), M['granite'])
        per += L
    # roof
    mb.face([P3(p, H + 0.02) for p in core], [(p.x / 4, p.y / 4) for p in core], M['roof'])

    # ---- Kiswa (raised for the Hajj season: 3.0 m -> top) ----
    k_off = offset_poly(core, 0.05)
    per = 0
    Z0 = 3.0
    for i in range(4):
        a0, a1 = k_off[i], k_off[(i + 1) % 4]
        L = (a1 - a0).length
        mb.quad(P3(a0, Z0), P3(a1, Z0), P3(a1, H + 0.05), P3(a0, H + 0.05),
                (per / 2, Z0 / 2), ((per + L) / 2, Z0 / 2), ((per + L) / 2, (H + 0.05) / 2), (per / 2, (H + 0.05) / 2), M['kiswa'])
        per += L
    # kiswa lip over the roof edge
    inner = offset_poly(core, -0.35)
    for i in range(4):
        a0, a1 = k_off[i], k_off[(i + 1) % 4]
        b0, b1 = inner[i], inner[(i + 1) % 4]
        mb.quad(P3(a0, H + 0.05), P3(a1, H + 0.05), P3(b1, H + 0.05), P3(b0, H + 0.05),
                (0, 0), (2, 0), (2, 0.2), (0, 0.2), M['kiswa'])
    # rolled hem where the kiswa is tied up
    hem_o = offset_poly(core, 0.11)
    per = 0
    for i in range(4):
        a0, a1 = k_off[i], k_off[(i + 1) % 4]
        b0, b1 = hem_o[i], hem_o[(i + 1) % 4]
        L = (a1 - a0).length
        u0, u1 = per / 2, (per + L) / 2
        mb.quad(P3(a0, Z0 - 0.06), P3(a1, Z0 - 0.06), P3(b1, Z0 - 0.02), P3(b0, Z0 - 0.02), (u0, 0), (u1, 0), (u1, .05), (u0, .05), M['kiswa'])
        mb.quad(P3(b0, Z0 - 0.02), P3(b1, Z0 - 0.02), P3(b1, Z0 + 0.14), P3(b0, Z0 + 0.14), (u0, .05), (u1, .05), (u1, .15), (u0, .15), M['kiswa'])
        mb.quad(P3(b0, Z0 + 0.14), P3(b1, Z0 + 0.14), P3(a1, Z0 + 0.18), P3(a0, Z0 + 0.18), (u0, .15), (u1, .15), (u1, .2), (u0, .2), M['kiswa'])
        per += L

    # ---- white cotton band (Ihram of the Kaaba) 0.5 -> 3.0 m, trimmed at the Black Stone and Yemeni corners ----
    trims = {  # (start trim at p0, end trim at p1) in metres
        0: (1.1, 0.0),   # B -> N : bare stone around the Black Stone
        1: (0.0, 0.0),
        2: (0.0, 0.8),   # W -> Y : Yemeni corner exposed
        3: (0.8, 1.1),   # Y -> B
    }
    for i in range(4):
        p0, p1, t, n, L = face_frame(i)
        s0, s1 = trims[i]
        o = n * 0.03
        q0 = p0 + t * s0 + o
        q1 = p1 - t * s1 + o
        # extend to the mitered corner when untrimmed so the band wraps the corner cleanly
        if s0 == 0:
            q0 = offset_poly(core, 0.03)[i]
        if s1 == 0:
            q1 = offset_poly(core, 0.03)[(i + 1) % 4]
        LL = (q1 - q0).length
        mb.quad(P3(q0, 0.5), P3(q1, 0.5), P3(q1, 3.0), P3(q0, 3.0), (0, 0), (LL / 4, 0), (LL / 4, 0.6), (0, 0.6), M['ihram'])

    # ---- Hizam (gold calligraphy belt) ----
    hz = offset_poly(core, 0.065)
    for i in range(4):
        a0, a1 = hz[i], hz[(i + 1) % 4]
        v_top = 1 - i * 256 / 2048
        v_bot = 1 - (i + 1) * 256 / 2048
        mb.quad(P3(a0, 8.45), P3(a1, 8.45), P3(a1, 9.40), P3(a0, 9.40), (0, v_bot), (1, v_bot), (1, v_top), (0, v_top), M['kiswa_gold'])

    # ---- decals (atlas regions, opaque on black) ----
    def atlas_uv(px, py, pw, ph):
        u0, u1 = px / 2048, (px + pw) / 2048
        v1, v0 = 1 - py / 2048, 1 - (py + ph) / 2048
        return (u0, v0), (u1, v0), (u1, v1), (u0, v1)

    UV_SITARA = atlas_uv(0, 1024, 512, 1024)
    UV_QANDIL = atlas_uv(512 + 6, 1024 + 6, 500, 500)
    UV_ROUND = atlas_uv(1024 + 6, 1024 + 6, 500, 500)
    UV_SQUARE = atlas_uv(512 + 6, 1536 + 6, 500, 500)

    def decal(i, s_center, z0, w, hgt, uvs, off=0.07):
        p0, p1, t, n, L = face_frame(i)
        c = p0 + t * s_center + n * off
        a, b = c - t * (w / 2), c + t * (w / 2)
        mb.quad(P3(a, z0), P3(b, z0), P3(b, z0 + hgt), P3(a, z0 + hgt), *uvs, M['kiswa_gold'])

    DOOR_S, DOOR_W = 2.95, 1.9
    SITARA_W = 3.4
    for i in range(4):
        L = face_frame(i)[4]
        for k in (1, 2, 3):
            s = L * k / 4
            if i == 0 and abs(s - DOOR_S) < SITARA_W / 2 + 0.7:
                continue
            decal(i, s, 6.95, 1.15, 1.15, UV_QANDIL)
        decal(i, 0.75, 7.25, 0.9, 0.9, UV_ROUND)
        decal(i, L - 0.75, 7.25, 0.9, 0.9, UV_ROUND)
    # door: Sitara curtain + square medallion above it
    decal(0, DOOR_S, 2.13, SITARA_W, 4.67, UV_SITARA, off=0.12)
    decal(0, DOOR_S, 7.05, 1.0, 1.0, UV_SQUARE)
    kaaba = mb.build('Kaaba', COL_KAABA)

    # ---- gold door threshold + side posts peeking out from the Sitara ----
    gb = MeshBuilder()
    p0, p1, t, n, L = face_frame(0)

    def box(center2, z0, z1, along, depth, mat, builder):
        c = center2
        a = c - t * (along / 2)
        b = c + t * (along / 2)
        lo, hi = n * 0.0, n * depth
        pts = [a + lo, b + lo, b + hi, a + hi]
        bot = [P3(p, z0) for p in pts]
        top = [P3(p, z1) for p in pts]
        uv = [(0, 0), (1, 0), (1, 1), (0, 1)]
        builder.face(top, uv, mat)
        builder.face(list(reversed(bot)), uv, mat)
        for k in range(4):
            builder.quad(bot[k], bot[(k + 1) % 4], top[(k + 1) % 4], top[k], *uv, mat)

    dc = p0 + t * DOOR_S
    box(dc, 1.98, 2.13, DOOR_W + 0.5, 0.32, M['gold'], gb)
    box(dc - t * (SITARA_W / 2 + 0.06), 2.0, 6.85, 0.12, 0.16, M['gold'], gb)
    box(dc + t * (SITARA_W / 2 + 0.06), 2.0, 6.85, 0.12, 0.16, M['gold'], gb)
    # Mizab (golden water spout) on the Hijr face, pointing into the Hijr
    q0, q1, tq, nq, Lq = face_frame(1)
    mc = (q0 + q1) / 2
    spout = MeshBuilder()
    for (x0, x1, z0, z1) in [(-0.16, 0.16, -0.06, 0.0), (-0.16, -0.12, 0.0, 0.2), (0.12, 0.16, 0.0, 0.2)]:
        a = mc + tq * x0
        b = mc + tq * x1
        pts = [a, b, b + nq * 1.6, a + nq * 1.6]
        bot = [P3(p, H - 0.25 + z0) for p in pts]
        top = [P3(p, H - 0.25 + z1) for p in pts]
        uv = [(0, 0), (1, 0), (1, 1), (0, 1)]
        spout.face(top, uv, M['gold'])
        spout.face(list(reversed(bot)), uv, M['gold'])
        for k in range(4):
            spout.quad(bot[k], bot[(k + 1) % 4], top[(k + 1) % 4], top[k], *uv, M['gold'])
    gold = gb.build('KaabaDoorGold', COL_KAABA)
    miz = spout.build('Mizab', COL_KAABA)
    miz.rotation_euler = (0, 0, 0)

    # ---- Black Stone in its silver frame, on the east corner ----
    build_black_stone()
    return kaaba


def build_black_stone():
    """Silver casing of the Black Stone, wrapped around the east corner like the real one:
    an egg-shaped shell (~0.62 x 0.86 m) with a thick raised lip around an oval opening,
    the dark stone fragments recessed inside. Centre ~1.5 m above the floor."""
    C = KAABA[0]
    nA = face_frame(3)[3]           # outward normal of the Yemeni->Black Stone face
    nB = face_frame(0)[3]           # outward normal of the Black Stone->Iraqi (door) face
    b = (nA + nB).normalized()      # corner bisector
    half = math.acos(max(-1.0, min(1.0, nA.dot(nB)))) / 2  # half the turn between the faces (~45 deg)
    rc = 0.06                       # small rounding of the corner under the casing (stays outside the stone edge)
    O = C - b * (rc / math.cos(half))  # centre of the circle tangent to both faces
    Z0 = 1.5

    def wrap(u, v, d):
        """u: arc length across the corner (- = face A side, + = face B side); v: height offset; d: lift off the wall."""
        lim = rc * half
        ab = math.atan2(b.y, b.x)
        if abs(u) <= lim:
            phi = ab + (u / rc)
            n = v2(math.cos(phi), math.sin(phi))
            p = O + n * rc
        else:
            sgn = 1 if u > 0 else -1
            phi = ab + sgn * half
            n = v2(math.cos(phi), math.sin(phi))
            p0 = O + n * rc
            t = v2(-n.y, n.x) * sgn
            p = p0 + t * (abs(u) - lim)
        # make sure the + side goes to face B (door face)
        return P3(p + n * (0.03 + d), Z0 + v), n

    # orientation check: +u must move towards face B
    pa, _ = wrap(0.3, 0, 0)
    if (Vector((pa.x, pa.y)) - C).dot(nB) < (Vector((pa.x, pa.y)) - C).dot(nA):
        _wrap = wrap
        wrap = lambda u, v, d: _wrap(-u, v, d)  # noqa: E731

    NT, NS = 36, 10
    inner = lambda th: (0.115 * math.cos(th), 0.15 * math.sin(th))
    def outer(th):
        s = math.sin(th)
        hw = 0.25 * (1 - 0.12 * s)          # a little narrower at the top (egg shape)
        return (hw * math.cos(th), 0.36 * s - 0.02)

    def depth(s):
        # thick rounded lip at the opening, tapering to a thin rolled edge
        lip = math.exp(-((s - 0.07) / 0.06) ** 2) * 0.03
        return 0.03 + 0.006 * (1 - s) + lip - 0.022 * max(0.0, (s - 0.86) / 0.14) ** 2

    mb = MeshBuilder()
    grid = []
    for j in range(NS + 1):
        s = j / NS
        row = []
        for k in range(NT):
            th = 2 * math.pi * k / NT
            iu, iv = inner(th)
            ou, ov = outer(th)
            u, v = iu + (ou - iu) * s, iv + (ov - iv) * s
            row.append((wrap(u, v, depth(s))[0], (0.5 + u, 0.5 + v)))
        grid.append(row)
    # back edge (closing the shell against the wall)
    back = [(wrap(*outer(2 * math.pi * k / NT), 0.0)[0], (0, 0)) for k in range(NT)]
    # inner tube going into the opening (recess)
    recess = []
    for k in range(NT):
        th = 2 * math.pi * k / NT
        iu, iv = inner(th)
        recess.append((wrap(iu * 0.93, iv * 0.93, 0.0)[0], (0.5 + iu, 0.5 + iv)))
    rings = [recess] + grid + [back]
    for j in range(len(rings) - 1):
        r0, r1 = rings[j], rings[j + 1]
        for k in range(NT):
            k1 = (k + 1) % NT
            mb.quad(r0[k][0], r1[k][0], r1[k1][0], r0[k1][0], r0[k][1], r1[k][1], r1[k1][1], r0[k1][1], M['silver'])
    casing = mb.build('BlackStoneCasing', COL_KAABA, smooth=True)

    # stone fragments: a recessed, lumpy dark surface inside the opening
    sb = MeshBuilder()
    NR = 4
    def lump(u, v):
        return 0.012 * math.sin(u * 61 + v * 23) * math.cos(v * 47 - u * 17) + 0.008 * math.sin(u * 140) * math.sin(v * 120)
    pts = []
    for j in range(NR + 1):
        f = j / NR
        row = []
        for k in range(NT):
            th = 2 * math.pi * k / NT
            iu, iv = inner(th)
            u, v = iu * 0.93 * f, iv * 0.93 * f
            row.append(wrap(u, v, -0.005 + lump(u, v) + 0.02 * (1 - f))[0])
        pts.append(row)
    for j in range(NR):
        for k in range(NT):
            k1 = (k + 1) % NT
            a, bb, c, d = pts[j][k], pts[j][k1], pts[j + 1][k1], pts[j + 1][k]
            if j == 0:
                sb.face([a, c, d], [(0, 0), (1, 1), (0, 1)], M['black_stone'])
            else:
                sb.face([a, d, c, bb], [(0, 0), (0, 1), (1, 1), (1, 0)], M['black_stone'])
    stone = sb.build('BlackStone', COL_KAABA, smooth=True)
    for o in (casing, stone):
        me = o.data
        # winding check: normals should face away from the wall
        me.update()
        n_avg = sum((p.normal for p in me.polygons), Vector((0, 0, 0)))
        if Vector((n_avg.x, n_avg.y)).dot(b) < 0:
            me.flip_normals()


def build_hijr():
    """Hijr Ismail (Hatim): D-shaped marble wall on the north-west face."""
    p0, p1, t, n, L = face_frame(1)
    mid = (p0 + p1) / 2
    a_in, b_in = L / 2 + 0.5, 8.44 - 0.5
    thick, hgt = 1.0, 1.31
    th0 = math.asin(2.1 / b_in)
    N = 40
    mb = MeshBuilder()

    def pt(theta, grow):
        # theta 0 -> Iraqi side ... pi -> Shami side (t points from Iraqi to Shami)
        return mid - t * ((a_in + grow) * math.cos(theta)) + n * ((b_in + grow) * math.sin(theta))

    thetas = [th0 + (math.pi - 2 * th0) * k / N for k in range(N + 1)]
    per = 0.0
    for k in range(N):
        i0, i1 = pt(thetas[k], 0), pt(thetas[k + 1], 0)
        o0, o1 = pt(thetas[k], thick), pt(thetas[k + 1], thick)
        seg = (o1 - o0).length
        u0, u1 = per / 3, (per + seg) / 3
        mb.quad(P3(o0, 0), P3(o1, 0), P3(o1, hgt), P3(o0, hgt), (u0, 0), (u1, 0), (u1, hgt / 3), (u0, hgt / 3), M['white_stone'])
        mb.quad(P3(i1, 0), P3(i0, 0), P3(i0, hgt), P3(i1, hgt), (u1, 0), (u0, 0), (u0, hgt / 3), (u1, hgt / 3), M['white_stone'])
        mb.quad(P3(i0, hgt), P3(o0, hgt), P3(o1, hgt + 0.0), P3(i1, hgt), (u0, 0), (u0, 0.3), (u1, 0.3), (u1, 0), M['white_stone'])
        per += seg
    for th in (thetas[0], thetas[-1]):
        i0, o0 = pt(th, 0), pt(th, thick)
        mb.quad(P3(i0, 0), P3(o0, 0), P3(o0, hgt), P3(i0, hgt), (0, 0), (0.3, 0), (0.3, 0.4), (0, 0.4), M['white_stone'])
    # top coping lip (slightly wider, grey marble)
    for k in range(N):
        i0, i1 = pt(thetas[k], -0.06), pt(thetas[k + 1], -0.06)
        o0, o1 = pt(thetas[k], thick + 0.06), pt(thetas[k + 1], thick + 0.06)
        mb.quad(P3(i0, hgt + 0.08), P3(o0, hgt + 0.08), P3(o1, hgt + 0.08), P3(i1, hgt + 0.08), (0, 0), (0, .3), (.3, .3), (.3, 0), M['shadharwan'])
        mb.quad(P3(o0, hgt), P3(o1, hgt), P3(o1, hgt + 0.08), P3(o0, hgt + 0.08), (0, 0), (.3, 0), (.3, .03), (0, .03), M['shadharwan'])
        mb.quad(P3(i1, hgt), P3(i0, hgt), P3(i0, hgt + 0.08), P3(i1, hgt + 0.08), (0, 0), (.3, 0), (.3, .03), (0, .03), M['shadharwan'])
    ob = mb.build('HijrIsmail', COL_KAABA, smooth=False)
    return ob


def build_maqam():
    """Maqam Ibrahim: marble/granite base, gilded octagonal cage with glass, glass bell dome, gold finial."""
    theta, r = math.pi / 4, 17.0
    loc = Vector((r * math.cos(theta), r * math.sin(theta), 0))
    parts = []
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=1.05, depth=0.45, location=loc + Vector((0, 0, 0.225)))
    o = bpy.context.object; o.data.materials.append(M['shadharwan']); parts.append(o)
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.92, depth=0.12, location=loc + Vector((0, 0, 0.51)))
    o = bpy.context.object; o.data.materials.append(M['gold']); parts.append(o)
    # glass body
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.78, depth=1.55, location=loc + Vector((0, 0, 1.345)))
    o = bpy.context.object; o.data.materials.append(M['glass']); parts.append(o)
    # gilded posts at the octagon corners
    for k in range(8):
        a = k * math.pi / 4 + math.pi / 8
        p = loc + Vector((0.8 * math.cos(a), 0.8 * math.sin(a), 1.345))
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.055, depth=1.6, location=p)
        o = bpy.context.object; o.data.materials.append(M['gold']); parts.append(o)
    # gilded lattice ring bands
    for z in (0.62, 1.35, 2.1):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.82, minor_radius=0.045, major_segments=8, minor_segments=4,
                                         location=loc + Vector((0, 0, z)))
        o = bpy.context.object; o.data.materials.append(M['gold']); parts.append(o)
    # bell dome (glass) with gold rim
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.8, location=loc + Vector((0, 0, 2.13)))
    o = bpy.context.object
    o.scale = (1, 1, 1.15)
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-3], context='VERTS')
    bm.to_mesh(o.data); bm.free()
    o.data.materials.append(M['glass']); parts.append(o)
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.16, radius2=0.0, depth=0.45, location=loc + Vector((0, 0, 3.25)))
    o = bpy.context.object; o.data.materials.append(M['gold']); parts.append(o)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.11, location=loc + Vector((0, 0, 3.02)))
    o = bpy.context.object; o.data.materials.append(M['gold']); parts.append(o)
    for o in parts:
        o.select_set(True)
        for c in o.users_collection:
            c.objects.unlink(o)
        COL_KAABA.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = 'MaqamIbrahim'
    bpy.ops.object.shade_flat()
    return ob


def build_mataf_floor(R=62.0, segs=96):
    mb = MeshBuilder()
    rings = [0.0, 20.0, 42.0, R]
    for j in range(len(rings) - 1):
        r0, r1 = rings[j], rings[j + 1]
        for k in range(segs):
            a0, a1 = 2 * math.pi * k / segs, 2 * math.pi * (k + 1) / segs
            pts = [Vector((r0 * math.cos(a0), r0 * math.sin(a0), 0)), Vector((r1 * math.cos(a0), r1 * math.sin(a0), 0)),
                   Vector((r1 * math.cos(a1), r1 * math.sin(a1), 0)), Vector((r0 * math.cos(a1), r0 * math.sin(a1), 0))]
            uvs = [(p.x / 5, p.y / 5) for p in pts]
            if r0 == 0:
                mb.face([pts[0], pts[1], pts[2]], uvs[:3], M['marble'])
            else:
                mb.face(pts, uvs, M['marble'])
    return mb.build('MatafFloor', COL_MATAF)


# ----------------------------------------------------------------------------------------------
# Arcade (Ottoman riwaq + Mataf expansion levels)
# ----------------------------------------------------------------------------------------------

def arch_outline(span, spring, rise, n):
    """Pointed (two-centred) arch opening, bottom-left -> apex -> bottom-right, n points per half."""
    s = span / 2
    cL = (rise ** 2 - s ** 2) / span  # centre offset (x) of the left arc (centre at x = +cL... mirrored)
    rad = cL + s
    left = []
    a0 = math.pi
    a1 = math.atan2(rise, -cL)
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        left.append((cL + rad * math.cos(a), spring + rad * math.sin(a)))
    pts = [(-s, 0.0)] + left
    right = [(-x, z) for (x, z) in reversed(left[:-1])] + [(s, 0.0)]
    return pts + right


def u_path(w, h, count):
    """Outer boundary of a bay facade (left side up, across the top, right side down), resampled to count points."""
    corners = [(-w / 2, 0.0), (-w / 2, h), (w / 2, h), (w / 2, 0.0)]
    lens = [math.dist(corners[i], corners[i + 1]) for i in range(3)]
    total = sum(lens)
    out = []
    for k in range(count):
        d = total * k / (count - 1)
        i = 0
        while i < 2 and d > lens[i]:
            d -= lens[i]
            i += 1
        f = d / lens[i] if lens[i] else 0
        a, b = corners[i], corners[i + 1]
        out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
    return out


def bay_mesh(name, w, h, spring, rise, pier, depth, mat, rail=False, cornice=True):
    """One arcade bay in local coords: facade in the XZ plane, front faces -Y (towards the Kaaba)."""
    mb = MeshBuilder()
    opening = arch_outline(w - pier, spring, rise, 8)
    outer = u_path(w, h, len(opening))
    # resample outer by matching param of opening (arc length) for nicer quads
    yF, yB = -depth / 2, depth / 2

    def uv(x, z):
        return (x / 3, z / 3)

    for k in range(len(opening) - 1):
        o0, o1 = opening[k], opening[k + 1]
        b0, b1 = outer[k], outer[k + 1]
        # front
        mb.quad(Vector((b0[0], yF, b0[1])), Vector((o0[0], yF, o0[1])), Vector((o1[0], yF, o1[1])), Vector((b1[0], yF, b1[1])),
                uv(*b0), uv(*o0), uv(*o1), uv(*b1), mat)
        # back
        mb.quad(Vector((b1[0], yB, b1[1])), Vector((o1[0], yB, o1[1])), Vector((o0[0], yB, o0[1])), Vector((b0[0], yB, b0[1])),
                uv(*b1), uv(*o1), uv(*o0), uv(*b0), mat)
        # intrados
        mb.quad(Vector((o0[0], yF, o0[1])), Vector((o0[0], yB, o0[1])), Vector((o1[0], yB, o1[1])), Vector((o1[0], yF, o1[1])),
                (k * 0.2, 0), (k * 0.2, depth / 3), ((k + 1) * 0.2, depth / 3), ((k + 1) * 0.2, 0), mat)
    if cornice:
        x0, x1 = -w / 2, w / 2
        z0, z1 = h - 0.45, h
        y0 = yF - 0.25
        mb.quad(Vector((x0, y0, z0)), Vector((x1, y0, z0)), Vector((x1, y0, z1)), Vector((x0, y0, z1)), (0, 0), (w / 3, 0), (w / 3, .15), (0, .15), M['white_stone'])
        mb.quad(Vector((x0, yF, z0)), Vector((x1, yF, z0)), Vector((x1, y0, z0)), Vector((x0, y0, z0)), (0, 0), (w / 3, 0), (w / 3, .1), (0, .1), M['white_stone'])
        mb.quad(Vector((x0, y0, z1)), Vector((x1, y0, z1)), Vector((x1, yF, z1)), Vector((x0, yF, z1)), (0, 0), (w / 3, 0), (w / 3, .1), (0, .1), M['white_stone'])
    if rail:
        x0, x1 = -(w - pier) / 2, (w - pier) / 2
        for (z0, z1, yy) in [(0.0, 1.05, yF + 0.05)]:
            mb.quad(Vector((x0, yy, z0)), Vector((x1, yy, z0)), Vector((x1, yy, z1)), Vector((x0, yy, z1)), (0, 0), (w / 3, 0), (w / 3, .35), (0, .35), M['white_stone'])
            mb.quad(Vector((x1, yy + 0.15, z0)), Vector((x0, yy + 0.15, z0)), Vector((x0, yy + 0.15, z1)), Vector((x1, yy + 0.15, z1)), (0, 0), (w / 3, 0), (w / 3, .35), (0, .35), M['white_stone'])
            mb.quad(Vector((x0, yy, z1)), Vector((x1, yy, z1)), Vector((x1, yy + 0.15, z1)), Vector((x0, yy + 0.15, z1)), (0, 0), (w / 3, 0), (w / 3, .05), (0, .05), M['white_stone'])
    ob = mb.build(name, COL_ARCADE)
    return ob.data


def ring_instances(me, name, R, N, z, col, phase=0.0):
    """Linked duplicates of one mesh around a circle, front facing the centre."""
    objs = []
    for k in range(N):
        a = 2 * math.pi * k / N + phase
        ob = bpy.data.objects.new(f'{name}_{k:03d}', me)
        ob.location = (R * math.cos(a), R * math.sin(a), z)
        ob.rotation_euler = (0, 0, a - math.pi / 2)  # local -Y -> towards the centre
        col.objects.link(ob)
        objs.append(ob)
    return objs


def ring_band(name, r0, r1, z0, z1, segs, mat, col, top=True, bottom=True, inner=True, outer=True):
    mb = MeshBuilder()
    for k in range(segs):
        a0, a1 = 2 * math.pi * k / segs, 2 * math.pi * (k + 1) / segs
        c0, s0, c1, s1 = math.cos(a0), math.sin(a0), math.cos(a1), math.sin(a1)
        P = lambda r, c, s, z: Vector((r * c, r * s, z))
        u0, u1 = r1 * a0 / 3, r1 * a1 / 3
        if top:
            mb.quad(P(r0, c0, s0, z1), P(r1, c0, s0, z1), P(r1, c1, s1, z1), P(r0, c1, s1, z1), (r0 * c0 / 4, r0 * s0 / 4), (r1 * c0 / 4, r1 * s0 / 4), (r1 * c1 / 4, r1 * s1 / 4), (r0 * c1 / 4, r0 * s1 / 4), mat)
        if bottom:
            mb.quad(P(r0, c1, s1, z0), P(r1, c1, s1, z0), P(r1, c0, s0, z0), P(r0, c0, s0, z0), (0, 0), (1, 0), (1, 1), (0, 1), mat)
        if inner:
            mb.quad(P(r0, c1, s1, z0), P(r0, c0, s0, z0), P(r0, c0, s0, z1), P(r0, c1, s1, z1), (u1, z0 / 3), (u0, z0 / 3), (u0, z1 / 3), (u1, z1 / 3), mat)
        if outer:
            mb.quad(P(r1, c0, s0, z0), P(r1, c1, s1, z0), P(r1, c1, s1, z1), P(r1, c0, s0, z1), (u0, z0 / 3), (u1, z0 / 3), (u1, z1 / 3), (u0, z1 / 3), mat)
    return mb.build(name, col)


def dome_mesh(name, r, drum_h, segs=12, rings=5):
    mb = MeshBuilder()
    mat_d, mat_l = M['white_stone'], M['lead']
    for k in range(segs):
        a0, a1 = 2 * math.pi * k / segs, 2 * math.pi * (k + 1) / segs
        mb.quad(Vector((r * math.cos(a0), r * math.sin(a0), 0)), Vector((r * math.cos(a1), r * math.sin(a1), 0)),
                Vector((r * math.cos(a1), r * math.sin(a1), drum_h)), Vector((r * math.cos(a0), r * math.sin(a0), drum_h)),
                (k / 4, 0), ((k + 1) / 4, 0), ((k + 1) / 4, .3), (k / 4, .3), mat_d)
        for j in range(rings):
            e0, e1 = (math.pi / 2) * j / rings, (math.pi / 2) * (j + 1) / rings
            r0, r1 = r * math.cos(e0), r * math.cos(e1)
            z0, z1 = drum_h + r * math.sin(e0), drum_h + r * math.sin(e1)
            p = [Vector((r0 * math.cos(a0), r0 * math.sin(a0), z0)), Vector((r0 * math.cos(a1), r0 * math.sin(a1), z0)),
                 Vector((r1 * math.cos(a1), r1 * math.sin(a1), z1)), Vector((r1 * math.cos(a0), r1 * math.sin(a0), z1))]
            uv = [(k / 4, j / 4), ((k + 1) / 4, j / 4), ((k + 1) / 4, (j + 1) / 4), (k / 4, (j + 1) / 4)]
            if j == rings - 1:
                mb.face(p[:3], uv[:3], mat_l)
            else:
                mb.face(p, uv, mat_l)
    ob = mb.build(name, COL_ARCADE, smooth=True)
    return ob


def build_arcade():
    # Ottoman portico (ground floor) - 60 bays, domes on the roof
    R0, N0 = 47.0, 60
    w0 = 2 * math.pi * R0 / N0
    me0 = bay_mesh('BayOttoman', w0 + 0.02, 8.0, 4.4, 3.0, 1.0, 1.3, M['stone'])
    tmpl = bpy.data.objects['BayOttoman']
    ring_instances(me0, 'Ottoman', R0, N0, 0.0, COL_ARCADE)
    bpy.data.objects.remove(tmpl)
    ring_band('OttomanRoof', R0 - 0.9, 54.5, 8.0, 8.7, N0, M['stone'], COL_ARCADE, inner=True, outer=False)
    dome = dome_mesh('DomeTmpl', 1.75, 0.55)
    for k in range(N0):
        a = 2 * math.pi * (k + 0.5) / N0
        ob = bpy.data.objects.new(f'Dome_{k:03d}', dome.data)
        ob.location = (50.6 * math.cos(a), 50.6 * math.sin(a), 8.7)
        COL_ARCADE.objects.link(ob)
    bpy.data.objects.remove(dome)
    # Mataf expansion (two upper levels behind the Ottoman portico)
    R1, N1 = 55.0, 64
    w1 = 2 * math.pi * R1 / N1
    me1 = bay_mesh('BayExpansion', w1 + 0.02, 8.4, 5.0, 2.9, 0.9, 1.1, M['white_stone'], rail=True)
    tmpl = bpy.data.objects['BayExpansion']
    ring_instances(me1, 'ExpansionL1', R1, N1, 8.7, COL_ARCADE)
    ring_instances(me1, 'ExpansionL2', R1, N1, 17.1, COL_ARCADE, phase=0.0)
    # ground level behind the Ottoman portico (closed wall) and floor slabs
    bpy.data.objects.remove(tmpl)
    ring_band('ExpansionSlab1', R1 - 0.6, 63, 17.1 - 0.5, 17.1, N1, M['white_stone'], COL_ARCADE, inner=True, outer=False, top=False)
    ring_band('ExpansionParapet', R1 - 0.6, 63, 25.5, 27.0, N1, M['white_stone'], COL_ARCADE)
    ring_band('BackWall', 62.5, 63, 0, 25.5, N1, M['stone'], COL_ARCADE, top=False, bottom=False)


def build_minarets():
    """Haram-style minarets (square base, octagonal shafts, balconies, lantern + finial). Built once, linked 6x."""
    mb = MeshBuilder()

    def prism(sides, r0, r1, z0, z1, mat, rot=0.0):
        for k in range(sides):
            a0 = 2 * math.pi * k / sides + rot
            a1 = 2 * math.pi * (k + 1) / sides + rot
            p = [Vector((r0 * math.cos(a0), r0 * math.sin(a0), z0)), Vector((r0 * math.cos(a1), r0 * math.sin(a1), z0)),
                 Vector((r1 * math.cos(a1), r1 * math.sin(a1), z1)), Vector((r1 * math.cos(a0), r1 * math.sin(a0), z1))]
            L = 2 * math.pi * r0 / sides
            mb.face(p, [(k * L / 4, z0 / 4), ((k + 1) * L / 4, z0 / 4), ((k + 1) * L / 4, z1 / 4), (k * L / 4, z1 / 4)], mat)

    def disc(sides, r, z, mat, up=True):
        pts = [Vector((r * math.cos(2 * math.pi * k / sides), r * math.sin(2 * math.pi * k / sides), z)) for k in range(sides)]
        if not up:
            pts.reverse()
        mb.face(pts, [(p.x / 4, p.y / 4) for p in pts], mat)

    st, wm, gd = M['stone'], M['white_stone'], M['gold']
    prism(4, 5.0, 5.0, 0, 28, st, rot=math.pi / 4)
    prism(4, 5.0, 3.6, 28, 30, wm, rot=math.pi / 4)
    prism(8, 3.3, 3.3, 30, 58, wm)
    prism(8, 3.3, 4.4, 58, 59, wm); disc(8, 4.4, 59, wm); prism(8, 4.4, 4.4, 59, 60.2, wm); disc(8, 4.4, 60.2, wm)
    prism(8, 2.9, 2.9, 60.2, 80, wm)
    prism(8, 2.9, 3.9, 80, 81, wm); disc(8, 3.9, 81, wm); prism(8, 3.9, 3.9, 81, 82, wm); disc(8, 3.9, 82, wm)
    prism(12, 2.4, 2.4, 82, 92, st)
    prism(12, 2.4, 2.8, 92, 93, wm)
    prism(12, 2.0, 2.0, 93, 99, wm)
    prism(12, 2.2, 0.15, 99, 106, gd)
    prism(6, 0.15, 0.04, 106, 112, gd)
    ob = mb.build('MinaretTmpl', COL_SKY)
    for k, a in enumerate([0.35, 1.2, 2.2, 3.3, 4.3, 5.4]):
        R = 96 + (k % 2) * 14
        inst = bpy.data.objects.new(f'Minaret_{k}', ob.data)
        inst.location = (R * math.cos(a), R * math.sin(a), 0)
        COL_SKY.objects.link(inst)
    bpy.data.objects.remove(ob)


# ----------------------------------------------------------------------------------------------
build_kaaba()
build_hijr()
build_maqam()
build_mataf_floor()
build_arcade()
build_minarets()

stats = {}
for ob in bpy.data.objects:
    if ob.type == 'MESH':
        tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
        stats[ob.data.name] = tris
uniq = sum(stats.values())
drawn = sum(sum(len(p.vertices) - 2 for p in ob.data.polygons) for ob in bpy.data.objects if ob.type == 'MESH')
print(f'[build] unique-mesh tris: {uniq}, drawn tris (with instances): {drawn}, objects: {len(bpy.data.objects)}')

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'kaaba_mataf.blend'))

# layout for the app's gameplay (collision, crowd paths), in app coords: x = east, z = -north
import json
app = lambda p: [round(p.x, 3), round(-p.y, 3)]
_p0, _p1, _t, _n, _L = face_frame(1)
layout = {
    'kaabaCorners': {k: app(p) for k, p in zip(['blackStone', 'iraqi', 'shami', 'yemeni'], KAABA)},
    'height': H,
    'hijr': {'center': app((_p0 + _p1) / 2), 'along': app(_t), 'out': app(_n),
             'outerA': round(_L / 2 + 0.5 + 1.0, 3), 'outerB': round(8.44 - 0.5 + 1.0, 3)},
    'maqam': app(v2(17 * math.cos(math.pi / 4), 17 * math.sin(math.pi / 4))),
    'matafRadius': 42.0,
}
with open(os.path.join(HERE, '..', 'src', 'data', 'kaaba-layout.json'), 'w') as f:
    json.dump(layout, f, indent=2)

# ----------------------------------------------------------------------------------------------
# preview renders
# ----------------------------------------------------------------------------------------------
if '--render' in ARGS:
    world = bpy.data.worlds.new('Sky')
    scene.world = world
    world.use_nodes = True
    wn = world.node_tree
    sky = wn.nodes.new('ShaderNodeTexSky')
    try:
        sky.sky_type = 'NISHITA'
    except TypeError:
        pass
    sky.sun_elevation = math.radians(52)
    sky.sun_rotation = math.radians(210)
    wn.links.new(sky.outputs['Color'], wn.nodes['Background'].inputs['Color'])
    wn.nodes['Background'].inputs['Strength'].default_value = 0.25
    sun_data = bpy.data.lights.new('Sun', 'SUN')
    sun_data.energy = 4.0
    sun_data.angle = math.radians(1.5)
    sun = bpy.data.objects.new('Sun', sun_data)
    sun.rotation_euler = (math.radians(38), 0, math.radians(30 + 180 - 90))
    scene.collection.objects.link(sun)
    scene.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
    scene.render.resolution_x, scene.render.resolution_y = 1600, 900
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.exposure = -1.1
    try:
        scene.eevee.taa_render_samples = 48
        scene.eevee.use_shadows = True
        scene.eevee.use_raytracing = True
    except AttributeError:
        pass
    cam_data = bpy.data.cameras.new('Cam')
    cam = bpy.data.objects.new('Cam', cam_data)
    scene.collection.objects.link(cam)
    scene.camera = cam

    def shoot(name, loc, target, lens=28):
        cam.location = loc
        d = Vector(target) - Vector(loc)
        cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        cam_data.lens = lens
        scene.render.filepath = os.path.join(OUT, f'render_{name}.png')
        bpy.ops.render.render(write_still=True)
        print('[render]', scene.render.filepath)

    # pilgrim eye level, facing the door + Black Stone corner from the north-east
    shoot('pilgrim_door', (20, 12, 1.65), (0, 0, 6), lens=24)
    shoot('black_stone', (9.9, 0.5, 1.75), (7.8, 0, 1.5), lens=42)
    shoot('aerial', (70, -60, 45), (0, 0, 4), lens=30)
    shoot('hijr_maqam', (-4, 26, 7), (-4, 4, 1.5), lens=24)
    shoot('hizam_closeup', (13, 9, 9), (4, 2, 8.6), lens=45)

# ----------------------------------------------------------------------------------------------
# glTF export
# ----------------------------------------------------------------------------------------------
if '--export' in ARGS:
    for ob in list(bpy.data.objects):
        if ob.type in ('CAMERA', 'LIGHT'):
            bpy.data.objects.remove(ob)
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(OUT, 'kaaba_mataf_raw.glb'),
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_image_format='AUTO',
        export_cameras=False,
        export_lights=False,
        export_extras=False,
        export_gpu_instances=True,
    )
    print('[export] done')


