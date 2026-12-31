"""Procedural modelling helpers for the WWI game, meant to run inside Blender.

Modelling convention (Blender native, Z-up):  forward = +X, left = +Y, up = +Z.
1 unit = 1 metre.

Export converts every model into the game's Y-up space:
    game = (-y, z, -x)     =>  forward = -Z, up = +Y, right = +X
This is a proper rotation, so triangle winding and handedness are preserved.

Binary mesh format (.wwm, little endian):
    char[4]  'WWM1'
    uint32   chunk count
    float32  bbox min xyz, bbox max xyz           (game space)
    per chunk:
        uint32 vertex count, uint32 index count
        float32 vertices: px py pz nx ny nz r g b  (9 floats each)
        uint16  indices (triangle list)
"""
import array
from types import SimpleNamespace
import math
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

# ----------------------------------------------------------------------------
# Palette
# ----------------------------------------------------------------------------
C = SimpleNamespace(
    KHAKI=(0.55, 0.50, 0.36), KHAKI_DARK=(0.42, 0.38, 0.27),
    OLIVE=(0.31, 0.34, 0.25), OLIVE_DARK=(0.22, 0.24, 0.17),
    FIELD_GREY=(0.40, 0.42, 0.44), STEEL=(0.22, 0.23, 0.25),
    STEEL_DARK=(0.11, 0.11, 0.12), STEEL_LIGHT=(0.50, 0.50, 0.52),
    BRASS=(0.72, 0.56, 0.26), COPPER=(0.62, 0.36, 0.20),
    WOOD=(0.42, 0.29, 0.17), WOOD_DARK=(0.26, 0.17, 0.10),
    BARK=(0.22, 0.17, 0.13), RUBBER=(0.08, 0.08, 0.08),
    LINEN=(0.76, 0.70, 0.56), LINEN_DARK=(0.60, 0.54, 0.42),
    DOPE_RED=(0.70, 0.11, 0.09), BLACK=(0.03, 0.03, 0.03),
    WHITE=(0.92, 0.92, 0.88), BLUE=(0.12, 0.22, 0.55), RED=(0.75, 0.10, 0.08),
    SAND=(0.66, 0.58, 0.40), SAND_DARK=(0.52, 0.45, 0.30),
    CONCRETE=(0.50, 0.49, 0.46), BRICK=(0.46, 0.28, 0.20),
    BRICK_DARK=(0.30, 0.18, 0.13), PLASTER=(0.62, 0.58, 0.50),
    SKIN=(0.78, 0.62, 0.50), BROWN_LEATHER=(0.30, 0.20, 0.12),
    BALLOON=(0.88, 0.80, 0.52), FLAME=(1.00, 0.55, 0.12),
    ENGINE=(0.18, 0.16, 0.14), GLASS=(0.25, 0.30, 0.34),
)

# ----------------------------------------------------------------------------
# Materials / parts / models
# ----------------------------------------------------------------------------
_MATS = {}


def _material(rgb):
    key = tuple(round(v, 3) for v in rgb[:3])
    if key in _MATS:
        return _MATS[key]
    name = "c_%02x%02x%02x" % tuple(int(round(v * 255)) for v in key)
    mt = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mt.diffuse_color = (key[0], key[1], key[2], 1.0)
    mt.use_nodes = True
    bsdf = mt.node_tree.nodes.get("Principled BSDF")
    if bsdf is not None:
        bsdf.inputs["Base Color"].default_value = (key[0], key[1], key[2], 1.0)
        bsdf.inputs["Roughness"].default_value = 0.75
    _MATS[key] = mt
    return mt


class Part:
    def __init__(self, key, bevel, smooth):
        self.key = key
        self.bevel = bevel
        self.smooth = smooth
        self.bm = bmesh.new()
        self.mats = []
        self.mat_map = {}
        self.keep_normals = False


class Model:
    """A named model made of one or more parts (each part becomes a Blender object)."""

    def __init__(self, name):
        self.name = name
        self.parts = {}
        self.cur = None
        self.use("main")

    def use(self, key, bevel=0.0, smooth=False):
        """Switch the active part. Bevel (metres) is applied by a Bevel modifier on hard edges."""
        if key not in self.parts:
            self.parts[key] = Part(key, bevel, smooth)
        self.cur = self.parts[key]
        return self

    def finalize(self, collection_name=None):
        coll = bpy.data.collections.new(collection_name or self.name)
        bpy.context.scene.collection.children.link(coll)
        objs = []
        for key, part in self.parts.items():
            if len(part.bm.faces) == 0:
                part.bm.free()
                continue
            if not part.keep_normals:
                bmesh.ops.recalc_face_normals(part.bm, faces=part.bm.faces[:])
            me = bpy.data.meshes.new("%s__%s" % (self.name, key))
            for mt in part.mats:
                me.materials.append(mt)
            part.bm.normal_update()
            part.bm.to_mesh(me)
            part.bm.free()
            me.update()
            ob = bpy.data.objects.new("%s__%s" % (self.name, key), me)
            coll.objects.link(ob)
            if part.bevel > 0.0:
                mod = ob.modifiers.new("Bevel", "BEVEL")
                mod.width = part.bevel
                mod.segments = 2
                mod.limit_method = "ANGLE"
                mod.angle_limit = math.radians(40)
            objs.append(ob)
        return objs


def _tag(m, faces, c):
    p = m.cur
    key = tuple(round(v, 3) for v in c[:3])
    if key not in p.mat_map:
        p.mat_map[key] = len(p.mats)
        p.mats.append(_material(key))
    idx = p.mat_map[key]
    for f in faces:
        f.material_index = idx
        f.smooth = p.smooth


# ----------------------------------------------------------------------------
# Transforms
# ----------------------------------------------------------------------------
def xf(t=(0, 0, 0), r=(0, 0, 0), s=(1, 1, 1)):
    return (Matrix.Translation(Vector(t))
            @ Euler(r, "XYZ").to_matrix().to_4x4()
            @ Matrix.Diagonal((s[0], s[1], s[2], 1.0)))


def V(*a):
    return Vector(a)


def rad(deg):
    return math.radians(deg)


# ----------------------------------------------------------------------------
# Primitives
# ----------------------------------------------------------------------------
def _new_faces(m, n0):
    return m.cur.bm.faces[n0:]


def box(m, c, center, size, rot=(0, 0, 0)):
    n0 = len(m.cur.bm.faces)
    bmesh.ops.create_cube(m.cur.bm, size=1.0, matrix=xf(center, rot, size))
    _tag(m, _new_faces(m, n0), c)


def box_basis(m, c, center, size, ex, ey, ez):
    """Box whose local axes are the given (unit) direction vectors."""
    R = Matrix(((ex[0], ey[0], ez[0], center[0]),
                (ex[1], ey[1], ez[1], center[1]),
                (ex[2], ey[2], ez[2], center[2]),
                (0, 0, 0, 1)))
    M = R @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    n0 = len(m.cur.bm.faces)
    bmesh.ops.create_cube(m.cur.bm, size=1.0, matrix=M)
    _tag(m, _new_faces(m, n0), c)


def cyl(m, c, p0, p1, r0, r1=None, seg=10):
    """Frustum/cylinder from p0 (radius r0) to p1 (radius r1)."""
    p0 = Vector(p0)
    p1 = Vector(p1)
    d = p1 - p0
    L = d.length
    r1 = r0 if r1 is None else r1
    rot = Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
    M = Matrix.Translation((p0 + p1) * 0.5) @ rot
    n0 = len(m.cur.bm.faces)
    bmesh.ops.create_cone(m.cur.bm, cap_ends=True, cap_tris=False, segments=seg,
                          radius1=r0, radius2=r1, depth=L, matrix=M)
    _tag(m, _new_faces(m, n0), c)


def beam(m, c, p0, p1, r, seg=5):
    return cyl(m, c, p0, p1, r, r, seg)


def sphere(m, c, center, radii, rot=(0, 0, 0), seg=12, rings=8):
    n0 = len(m.cur.bm.faces)
    bmesh.ops.create_uvsphere(m.cur.bm, u_segments=seg, v_segments=rings,
                              radius=1.0, matrix=xf(center, rot, radii))
    _tag(m, _new_faces(m, n0), c)


def loft(m, c, rings, cap0=True, cap1=True, M=None):
    """Skin a sequence of closed rings (same point count) into a surface."""
    bm = m.cur.bm
    if M is None:
        M = Matrix.Identity(4)
    n = len(rings[0])
    V_ = []
    for ring in rings:
        assert len(ring) == n, "loft rings need equal point counts"
        V_.append([bm.verts.new(M @ Vector(p)) for p in ring])
    faces = []
    for r in range(len(rings) - 1):
        a = V_[r]
        b = V_[r + 1]
        for i in range(n):
            j = (i + 1) % n
            faces.append(bm.faces.new((a[i], a[j], b[j], b[i])))
    if cap0:
        faces.append(bm.faces.new(V_[0]))
    if cap1:
        faces.append(bm.faces.new(V_[-1]))
    _tag(m, faces, c)
    return faces


def ring_xz_to_3d(poly, y):
    return [(x, y, z) for (x, z) in poly]


def prism_xz(m, c, poly, y0, y1):
    """Extrude a closed polygon given in (x, z) between y0 and y1."""
    return loft(m, c, [ring_xz_to_3d(poly, y0), ring_xz_to_3d(poly, y1)])


def lathe(m, c, prof, seg=14, M=None, cap0=False, cap1=False):
    """Revolve (radius, z) profile around the Z axis."""
    rings = []
    for r, z in prof:
        rings.append([(r * math.cos(2 * math.pi * i / seg),
                       r * math.sin(2 * math.pi * i / seg), z) for i in range(seg)])
    return loft(m, c, rings, cap0, cap1, M)


def ellipse_ring(cx, cy, cz, ry, rz, seg=12, x=0.0):
    return [(x, cy + ry * math.cos(2 * math.pi * i / seg), cz + rz * math.sin(2 * math.pi * i / seg))
            for i in range(seg)]


def fuselage(m, c, profile, seg=12):
    """profile: list of (x, half_width_y, half_height_z, centre_z), nose first."""
    rings = []
    for (x, ry, rz, zc) in profile:
        rings.append([(x, ry * math.cos(2 * math.pi * i / seg), zc + rz * math.sin(2 * math.pi * i / seg))
                      for i in range(seg)])
    return loft(m, c, rings, True, True)


def airfoil_profile(thick=0.12, n=7):
    """Closed symmetric airfoil as (u, v): u chordwise 0 (LE) .. 1 (TE), v vertical half-thickness."""
    def yt(u):
        u = max(u, 0.0)
        return 5.0 * thick * (0.2969 * math.sqrt(u) - 0.126 * u - 0.3516 * u * u
                              + 0.2843 * u ** 3 - 0.1015 * u ** 4)
    us = [0.5 * (1 - math.cos(math.pi * i / n)) for i in range(n + 1)]
    upper = [(u, yt(u)) for u in reversed(us)]
    lower = [(u, -yt(u)) for u in us[1:-1]]
    return upper + lower


def wing(m, c, half, c_root, taper, x_le, z, dihedral=0.0, sweep=0.0,
         thick=0.12, stations=9, sweep_positions=False):
    """Tapered, optionally swept and dihedral wing spanning y in [-half, +half]."""
    prof = airfoil_profile(thick)
    rings = []
    for k in range(stations):
        y = -half + 2.0 * half * k / (stations - 1)
        ay = abs(y)
        cc = c_root * (1.0 - (1.0 - taper) * ay / half)
        xo = x_le - ay * math.tan(sweep)
        zo = z + ay * math.tan(dihedral)
        rings.append([(xo - cc * u, y, zo + cc * v) for (u, v) in prof])
    return loft(m, c, rings, True, True)


def wing_chord_x(x_le, c_root, taper, half, y):
    """Helper: leading-edge-to-centre x for placing struts on a wing."""
    cc = c_root * (1.0 - (1.0 - taper) * abs(y) / half)
    return x_le - 0.45 * cc


def track_perimeter(poly, spacing):
    cx = sum(p[0] for p in poly) / len(poly)
    cz = sum(p[1] for p in poly) / len(poly)
    out = []
    n = len(poly)
    for i in range(n):
        ax, az = poly[i]
        bx, bz = poly[(i + 1) % n]
        ex, ez = bx - ax, bz - az
        L = math.hypot(ex, ez)
        tx, tz = ex / L, ez / L
        nx, nz = tz, -tx
        mx, mz = (ax + bx) * 0.5 - cx, (az + bz) * 0.5 - cz
        if mx * nx + mz * nz < 0:
            nx, nz = -nx, -nz
        s = 0.0
        while s < L:
            out.append(((ax + tx * s, az + tz * s), (tx, tz), (nx, nz)))
            s += spacing
    return out


def track_belt(m, c_belt, c_link, poly, y0, y1, spacing=0.3, link_len=0.2, link_t=0.1):
    """Solid track belt (prism) plus transverse grouser links along its outer perimeter."""
    prism_xz(m, c_belt, poly, y0, y1)
    ym = 0.5 * (y0 + y1)
    w = abs(y1 - y0) + 0.02
    for (p, t, n) in track_perimeter(poly, spacing):
        center = (p[0] + n[0] * link_t * 0.5, ym, p[1] + n[1] * link_t * 0.5)
        box_basis(m, c_link, center, (link_len, w, link_t),
                  (t[0], 0, t[1]), (0, 1, 0), (n[0], 0, n[1]))


def wheel(m, c_tire, c_rim, centre, radius, width, spokes=8, axis="y"):
    """Wheel with its axle along Y (axis='y') or X."""
    cx, cy, cz = centre
    if axis == "y":
        p0 = (cx, cy - width * 0.5, cz)
        p1 = (cx, cy + width * 0.5, cz)
        rot_spokes = [(0, k * math.pi / spokes, 0) for k in range(spokes)]
    else:
        p0 = (cx - width * 0.5, cy, cz)
        p1 = (cx + width * 0.5, cy, cz)
        rot_spokes = [(k * math.pi / spokes, 0, 0) for k in range(spokes)]
    cyl(m, c_tire, p0, p1, radius, radius, seg=16)
    cyl(m, c_rim, p0, p1, radius * 0.92, radius * 0.92, seg=16)
    cyl(m, c_rim, (p0[0], p0[1] - 0.02, p0[2]), (p1[0], p1[1] + 0.02, p1[2]), radius * 0.28, radius * 0.28, seg=10)
    for r in rot_spokes:
        if axis == "y":
            box(m, c_rim, centre, (radius * 1.7, width * 0.55, 0.035), r)
        else:
            box(m, c_rim, centre, (width * 0.55, radius * 1.7, 0.035), r)


def rivets_row(m, c, p0, p1, count, r=0.018, normal=(0, 0, 1)):
    p0 = Vector(p0)
    p1 = Vector(p1)
    for k in range(count):
        t = (k + 0.5) / count
        p = p0.lerp(p1, t)
        sphere(m, c, p, (r, r, r), seg=6, rings=4)


# ----------------------------------------------------------------------------
# Export
# ----------------------------------------------------------------------------
def to_game(v):
    return (-v[1], v[2], -v[0])


class _Chunk:
    def __init__(self):
        self.verts = array.array("f")
        self.idx = array.array("H")
        self.lookup = {}
        self.count = 0


def export_objects(objs, path):
    """Export a list of Blender objects (all in local space) to a .wwm file."""
    dg = bpy.context.evaluated_depsgraph_get()
    chunks = [_Chunk()]
    bmin = [float("inf")] * 3
    bmax = [float("-inf")] * 3
    LIMIT = 60000

    for ob in objs:
        ev = ob.evaluated_get(dg)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        cn = me.corner_normals
        mat_cols = [tuple(mt.diffuse_color[:3]) if mt else (1.0, 0.0, 1.0) for mt in me.materials]
        col_attr = me.color_attributes.get("Col")
        for tri in me.loop_triangles:
            poly = me.polygons[tri.polygon_index]
            base = mat_cols[poly.material_index] if mat_cols else (0.5, 0.5, 0.5)
            keys = []
            for li in tri.loops:
                lp = me.loops[li]
                co = me.vertices[lp.vertex_index].co
                n = cn[li].vector if poly.use_smooth else poly.normal
                col = base
                if col_attr is not None:
                    if col_attr.domain == "CORNER":
                        col = tuple(col_attr.data[li].color[:3])
                    elif col_attr.domain == "POINT":
                        col = tuple(col_attr.data[lp.vertex_index].color[:3])
                px, py, pz = to_game(co)
                nx, ny, nz = to_game(n)
                keys.append((px, py, pz, nx, ny, nz, col[0], col[1], col[2]))
            ch = chunks[-1]
            new = sum(1 for k in keys
                      if (round(k[0], 4), round(k[1], 4), round(k[2], 4), round(k[3], 3), round(k[4], 3),
                          round(k[5], 3), round(k[6], 3), round(k[7], 3), round(k[8], 3)) not in ch.lookup)
            if ch.count + new > LIMIT:
                chunks.append(_Chunk())
                ch = chunks[-1]
            for k in keys:
                lk = (round(k[0], 4), round(k[1], 4), round(k[2], 4), round(k[3], 3), round(k[4], 3),
                      round(k[5], 3), round(k[6], 3), round(k[7], 3), round(k[8], 3))
                if lk not in ch.lookup:
                    ch.lookup[lk] = ch.count
                    ch.count += 1
                    ch.verts.extend(k)
                    for a in range(3):
                        bmin[a] = min(bmin[a], k[a])
                        bmax[a] = max(bmax[a], k[a])
                ch.idx.append(ch.lookup[lk])
        ev.to_mesh_clear()

    if sys.byteorder == "big":
        for ch in chunks:
            ch.verts.byteswap()
            ch.idx.byteswap()
    with open(path, "wb") as f:
        f.write(b"WWM1")
        f.write(array.array("I", [len(chunks)]).tobytes())
        f.write(array.array("f", bmin + bmax).tobytes())
        for ch in chunks:
            f.write(array.array("I", [ch.count, len(ch.idx)]).tobytes())
            f.write(ch.verts.tobytes())
            f.write(ch.idx.tobytes())
    tri_count = sum(len(ch.idx) for ch in chunks) // 3
    return tri_count, sum(ch.count for ch in chunks), len(chunks)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _MATS.clear()
