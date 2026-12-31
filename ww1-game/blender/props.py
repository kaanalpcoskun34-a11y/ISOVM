"""Infantry, trench furniture, ruins, trees and effect meshes. Units in metres."""
import math
import random

import bmesh
from mathutils import Vector

from ww1_lib import (C, box, box_basis, beam, cyl, sphere, loft, xf, rivets_row)


# ----------------------------------------------------------------------------
# Infantry (origin at feet, facing +X)
# ----------------------------------------------------------------------------
def build_soldier(m, nation):
    british = nation == "british"
    uni = C.KHAKI if british else C.FIELD_GREY
    helmet = C.OLIVE_DARK if british else C.STEEL
    m.use("body", bevel=0.02)
    for y in (-0.13, 0.13):
        box(m, uni, (0.0, y, 0.42), (0.2, 0.2, 0.84))            # trousers
        box(m, C.BROWN_LEATHER, (0.05, y, 0.06), (0.3, 0.22, 0.12))  # boots
    box(m, uni, (0.0, 0.0, 1.18), (0.28, 0.44, 0.62))            # tunic
    box(m, C.BROWN_LEATHER, (-0.21, 0.0, 1.2), (0.14, 0.32, 0.36))  # pack
    box(m, C.BROWN_LEATHER, (0.0, 0.0, 0.88), (0.3, 0.46, 0.06))   # belt
    beam(m, uni, (0.0, -0.22, 1.42), (0.04, -0.27, 0.92), 0.06, seg=6)   # left arm
    beam(m, uni, (0.0, 0.22, 1.42), (0.36, 0.12, 1.2), 0.06, seg=6)      # right arm
    m.use("head", smooth=True)
    sphere(m, C.SKIN, (0.0, 0.0, 1.66), (0.11, 0.1, 0.12), seg=10, rings=6)
    if british:  # Brodie helmet: dome with a deep brim
        sphere(m, helmet, (0.0, 0.0, 1.72), (0.165, 0.165, 0.1), seg=12, rings=6)
        cyl(m, helmet, (0.0, 0.0, 1.71), (0.0, 0.0, 1.74), 0.18, 0.18, seg=12)
    else:       # Stahlhelm: taller dome with a rear ridge
        sphere(m, helmet, (0.0, 0.0, 1.74), (0.15, 0.15, 0.115), seg=12, rings=6)
        box(m, helmet, (-0.1, 0.0, 1.83), (0.14, 0.04, 0.05))
    m.use("gear", bevel=0.01)
    beam(m, C.WOOD_DARK, (-0.05, -0.2, 1.32), (1.15, 0.0, 1.18), 0.022, seg=6)  # rifle
    box(m, C.WOOD, (-0.1, -0.2, 1.33), (0.32, 0.1, 0.12))                        # stock
    beam(m, C.STEEL_DARK, (0.55, -0.02, 1.2), (1.1, 0.0, 1.18), 0.012, seg=5)   # bayonet


# ----------------------------------------------------------------------------
# Trench furniture
# ----------------------------------------------------------------------------
def build_sandbag_wall(m):
    rnd = random.Random(5)
    m.use("bags", smooth=True)
    for layer in range(3):
        n = 7 if layer != 1 else 6
        spacing = 0.57
        shift = 0.0 if layer != 1 else spacing * 0.5
        z = 0.16 + layer * 0.24
        for row in (-0.19, 0.19):
            for k in range(n):
                x = (k - (n - 1) / 2.0) * spacing + shift * (1 if row > 0 else 0)
                x += rnd.uniform(-0.03, 0.03)
                col = rnd.choice([C.SAND, C.SAND_DARK, C.KHAKI])
                sphere(m, col, (x, row + rnd.uniform(-0.02, 0.02), z + rnd.uniform(-0.02, 0.02)),
                       (0.29, 0.17, 0.12), rot=(0, 0, rnd.uniform(-0.2, 0.2)), seg=10, rings=6)


def build_barbed_wire(m):
    """6 m section: wooden stakes, three strands along +X, barbs on each strand."""
    m.use("posts", bevel=0.0)
    for x in (0.0, 1.5, 3.0, 4.5, 6.0):
        cyl(m, C.WOOD_DARK, (x, 0.0, 0.0), (x, 0.0, 1.3), 0.035, 0.03, seg=6)
    m.use("wire")
    strands = (0.35, 0.7, 1.05)
    for z in strands:
        beam(m, C.STEEL_LIGHT, (0.0, 0.0, z), (6.0, 0.0, z), 0.009, seg=3)
    x = 0.05
    while x < 5.95:
        for z in strands:
            beam(m, C.STEEL_DARK, (x - 0.035, 0.0, z - 0.035), (x + 0.035, 0.0, z + 0.035), 0.0055, seg=3)
            beam(m, C.STEEL_DARK, (x - 0.035, 0.0, z + 0.035), (x + 0.035, 0.0, z - 0.035), 0.0055, seg=3)
        x += 0.12


def build_tree(m, seed, height, trunk, branches):
    """Leafless tree: trunk plus recursively branching limbs."""
    rnd = random.Random(seed)
    m.use("trunk", smooth=True)
    cyl(m, C.BARK, (0, 0, 0), (0, 0, 0.5), trunk * 1.5, trunk, seg=9)
    cyl(m, C.BARK, (0, 0, 0.5), (0, 0, height), trunk, trunk * 0.3, seg=9)
    m.use("limbs", smooth=True)

    def grow(p, d, length, r, depth):
        e = p + d * length
        beam(m, C.BARK, p, e, r, seg=5)
        if depth <= 0 or length < 0.3:
            return
        for _ in range(rnd.choice([2, 3])):
            jitter = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.2, 0.5)))
            nd = (d + jitter * 0.7).normalized()
            grow(e, nd, length * rnd.uniform(0.6, 0.75), r * 0.62, depth - 1)

    for _ in range(branches):
        h = height * rnd.uniform(0.5, 0.95)
        az = rnd.uniform(0, 2 * math.pi)
        el = rnd.uniform(0.35, 1.1)
        d = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el)))
        grow(Vector((0, 0, h)), d, height * rnd.uniform(0.22, 0.36), trunk * 0.5, 3)


# ----------------------------------------------------------------------------
# Ruined house with broken walls, window and door openings
# ----------------------------------------------------------------------------
def _wall_run(m, c, a, b, height, thick, openings, rnd):
    ax, ay = a
    bx, by = b
    L = math.hypot(bx - ax, by - ay)
    ux, uy = (bx - ax) / L, (by - ay) / L
    nx, ny = -uy, ux
    n = max(1, int(L / 0.5))
    seg = L / n
    for i in range(n):
        sm = (i + 0.5) * seg
        top = height * rnd.uniform(0.72, 1.0)
        cx = ax + ux * sm
        cy = ay + uy * sm
        hole = None
        for (o0, o1, z0, z1) in openings:
            if o0 <= sm <= o1:
                hole = (z0, z1)
        if hole is None:
            box_basis(m, c, (cx, cy, top * 0.5), (seg + 0.02, thick, top),
                      (ux, uy, 0), (nx, ny, 0), (0, 0, 1))
        else:
            z0, z1 = hole
            if z0 > 0.02:
                box_basis(m, c, (cx, cy, z0 * 0.5), (seg + 0.02, thick, z0),
                          (ux, uy, 0), (nx, ny, 0), (0, 0, 1))
            if top > z1 + 0.05:
                box_basis(m, c, (cx, cy, (z1 + top) * 0.5), (seg + 0.02, thick, top - z1),
                          (ux, uy, 0), (nx, ny, 0), (0, 0, 1))


def build_ruin_house(m):
    rnd = random.Random(77)
    H = 3.4
    T = 0.35
    m.use("walls", bevel=0.02)
    _wall_run(m, C.BRICK, (-4, -3), (4, -3), H, T,
              [(1.0, 2.0, 1.0, 2.1), (3.6, 4.5, 0.0, 2.2), (6.0, 7.0, 1.0, 2.1)], rnd)
    _wall_run(m, C.BRICK_DARK, (4, -3), (4, 3), H, T,
              [(2.0, 3.0, 1.1, 2.1), (4.0, 5.0, 1.1, 2.1)], rnd)
    _wall_run(m, C.BRICK, (4, 3), (-4, 3), H, T,
              [(2.0, 3.0, 1.0, 2.0), (5.0, 6.0, 1.0, 2.0)], rnd)
    _wall_run(m, C.BRICK_DARK, (-4, 3), (-4, -3), H, T,
              [(1.5, 2.5, 1.0, 2.0), (3.5, 4.5, 1.0, 2.0)], rnd)
    m.use("floor")
    box(m, C.CONCRETE, (0.0, 0.0, 0.04), (7.2, 5.2, 0.08))
    # fallen roof beam and debris
    beam(m, C.WOOD_DARK, (-3.6, -2.6, 0.2), (1.2, 1.4, 2.2), 0.12, seg=6)
    m.use("rubble", bevel=0.03)
    for _ in range(18):
        ang = rnd.uniform(0, 2 * math.pi)
        r = rnd.uniform(4.3, 8.0)
        size = rnd.uniform(0.25, 0.7)
        box(m, rnd.choice([C.BRICK, C.BRICK_DARK, C.CONCRETE]),
            (math.cos(ang) * r, math.sin(ang) * r, size * 0.3),
            (size, size * rnd.uniform(0.6, 1.0), size * 0.6),
            (rnd.uniform(0, 0.4), rnd.uniform(0, 0.4), rnd.uniform(0, 3.1)))


# ----------------------------------------------------------------------------
# Concrete pillbox
# ----------------------------------------------------------------------------
def build_bunker(m):
    m.use("concrete", bevel=0.2)
    box(m, C.CONCRETE, (0.0, 0.0, 1.2), (4.0, 3.4, 2.4))
    m.use("roof", bevel=0.12)
    box(m, C.CONCRETE, (0.0, 0.0, 2.62), (4.6, 4.0, 0.45))
    m.use("embrasures")
    for (x, y, z) in [(2.02, -0.8, 1.4), (2.02, 0.8, 1.4), (-2.02, 0.0, 1.4), (0.0, -1.72, 1.4)]:
        if abs(x) > 0:
            box(m, C.BLACK, (x, y, z), (0.06, 0.6, 0.38))
        else:
            box(m, C.BLACK, (x, y, z), (0.6, 0.06, 0.38))
    box(m, C.BLACK, (-2.02, 0.0, 0.5), (0.06, 0.9, 0.9))  # door
    m.use("crack", bevel=0.02)
    rnd = random.Random(3)
    for _ in range(9):
        box(m, C.CONCRETE, (rnd.uniform(-1.8, 1.8), rnd.uniform(-1.5, 1.5), 0.02),
            (rnd.uniform(0.4, 0.9), rnd.uniform(0.3, 0.6), 0.04), (0, 0, rnd.uniform(0, 3)))


# ----------------------------------------------------------------------------
# Aircraft hangar (arched canvas roof)
# ----------------------------------------------------------------------------
def build_hangar(m):
    R = 4.6
    stations = [-7.0, -3.5, 0.0, 3.5, 7.0]
    n = 12
    m.use("canvas", smooth=True)
    rings = []
    for x in stations:
        rings.append([(x, R * math.cos(math.pi * i / (n - 1)), R * math.sin(math.pi * i / (n - 1)))
                      for i in range(n)])
    loft(m, C.KHAKI_DARK, rings, cap0=False, cap1=False)
    m.use("ribs", bevel=0.03)
    for x in stations:
        for i in range(n - 1):
            a = (x, R * math.cos(math.pi * i / (n - 1)), R * math.sin(math.pi * i / (n - 1)))
            b = (x, R * math.cos(math.pi * (i + 1) / (n - 1)), R * math.sin(math.pi * (i + 1) / (n - 1)))
            beam(m, C.STEEL_DARK, a, b, 0.07, seg=5)
    m.use("door")
    box(m, C.WOOD_DARK, (7.1, 0.0, 2.0), (0.12, 7.6, 3.8))
    box(m, C.WOOD_DARK, (-7.1, 0.0, 2.0), (0.12, 7.6, 3.8))


# ----------------------------------------------------------------------------
# Flags (capture markers)
# ----------------------------------------------------------------------------
def build_flag(m, nation):
    m.use("pole")
    cyl(m, C.WOOD, (0, 0, 0), (0, 0, 4.4), 0.045, 0.04, seg=8)
    m.use("cloth")
    if nation == "british":
        box(m, C.RED, (0.0, 0.9, 3.6), (0.04, 1.8, 1.2))
        box(m, C.WHITE, (0.03, 0.9, 3.6), (0.04, 1.8, 0.22))
        box(m, C.WHITE, (0.03, 0.9, 3.6), (0.04, 0.3, 1.2))
        box(m, C.BLUE, (0.035, 0.42, 3.9), (0.04, 0.62, 0.55))
    else:
        box(m, C.BLACK, (0.0, 0.9, 4.0), (0.04, 1.8, 0.4))
        box(m, C.WHITE, (0.0, 0.9, 3.6), (0.04, 1.8, 0.4))
        box(m, C.RED, (0.0, 0.9, 3.2), (0.04, 1.8, 0.4))


def build_ammo_crate(m):
    m.use("crate", bevel=0.02)
    box(m, C.WOOD, (0.0, 0.0, 0.3), (0.9, 0.55, 0.55))
    for z in (0.1, 0.3, 0.5):
        box(m, C.WOOD_DARK, (0.0, -0.285, z), (0.9, 0.02, 0.03))
        box(m, C.WOOD_DARK, (0.0, 0.285, z), (0.9, 0.02, 0.03))
    m.use("straps")
    for x in (-0.3, 0.3):
        box(m, C.STEEL, (x, 0.0, 0.3), (0.06, 0.6, 0.6))


def build_shell(m):
    """Artillery shell lying along +X."""
    m.use("body", smooth=True)
    cyl(m, C.BRASS, (-0.25, 0, 0), (0.22, 0, 0), 0.075, 0.075, seg=12)
    cyl(m, C.STEEL_LIGHT, (0.22, 0, 0), (0.42, 0, 0), 0.075, 0.012, seg=12)
    m.use("band")
    cyl(m, C.COPPER, (-0.2, 0, 0), (-0.14, 0, 0), 0.082, 0.082, seg=12)


# ----------------------------------------------------------------------------
# Effect meshes (tinted and scaled by the game)
# ----------------------------------------------------------------------------
def _ico(m, subdiv, radius=1.0, jitter=None, seed=1):
    rnd = random.Random(seed)
    part = m.cur
    bmesh.ops.create_icosphere(part.bm, subdivisions=subdiv, radius=radius)
    if jitter:
        for v in part.bm.verts:
            s = rnd.uniform(1.0 - jitter, 1.0 + jitter)
            v.co *= s
    for f in part.bm.faces:
        f.material_index = 0
        f.smooth = part.smooth
    if not part.mats:
        from ww1_lib import _material
        part.mats.append(_material(C.WHITE))


def build_fx_puff(m):
    m.use("puff", smooth=True)
    _ico(m, 2)


def build_fx_debris(m):
    m.use("debris", smooth=False)
    _ico(m, 1, jitter=0.25, seed=9)


def build_fx_tracer(m):
    m.use("tracer")
    box(m, C.FLAME, (0.0, 0.0, 0.0), (1.0, 0.05, 0.05))


def build_fx_disc(m):
    m.use("disc")
    cyl(m, C.WHITE, (0, 0, 0), (0, 0, 0.02), 1.0, 1.0, seg=28)
