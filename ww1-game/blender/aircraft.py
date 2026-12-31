"""WWI aircraft (biplane, triplane), their propellers and an observation balloon.

Forward = +X, up = +Z, left = +Y. Propellers are separate meshes whose origin is the hub,
so the game can spin them about X.
"""
import math
import random

from ww1_lib import (C, box, beam, cyl, fuselage, sphere, wheel, wing, wing_chord_x)


def _gun_pair(m, x, z, y=0.2, length=0.8):
    m.use("guns")
    for s in (-1, 1):
        box(m, C.STEEL_DARK, (x - 0.12, s * y, z), (0.36, 0.09, 0.09))
        cyl(m, C.STEEL_DARK, (x, s * y, z), (x + length, s * y, z - 0.02), 0.032, 0.028, seg=6)


def _gear(m, x, half_axle, z_axle, radius, width, legs_from_z=0.0, spread=0.25):
    m.use("gear")
    for s in (-1, 1):
        beam(m, C.WOOD_DARK, (x, s * spread, legs_from_z), (x, s * half_axle, z_axle), 0.04, seg=6)
        wheel(m, C.RUBBER, C.WOOD, (x, s * half_axle, z_axle), radius, width, spokes=6)
    beam(m, C.WOOD_DARK, (x, -half_axle, z_axle), (x, half_axle, z_axle), 0.03, seg=6)


def _tail(m, fin_x, plane_x, plane_z, plane_span, fin_h, fill, fill_dark):
    m.use("tail")
    box(m, fill, (plane_x, 0.0, plane_z), (1.2, plane_span, 0.06))
    box(m, fill_dark, (plane_x - 0.55, 0.0, plane_z), (0.5, plane_span * 0.92, 0.05))
    box(m, fill, (fin_x, 0.0, plane_z + fin_h * 0.5), (1.05, 0.07, fin_h))
    box(m, fill_dark, (fin_x - 0.55, 0.0, plane_z + fin_h * 0.5), (0.45, 0.06, fin_h * 0.9))


def _roundel(m, x, y, z):
    """Flat RAF-style roundel decal on a wing top (blue ring, white, red centre)."""
    m.use("decals")
    cyl(m, C.BLUE, (x, y, z), (x, y, z + 0.008), 0.36, 0.36, seg=18)
    cyl(m, C.WHITE, (x, y, z + 0.004), (x, y, z + 0.012), 0.28, 0.28, seg=18)
    cyl(m, C.RED, (x, y, z + 0.008), (x, y, z + 0.016), 0.14, 0.14, seg=14)


def _prop(m, radius, blade=C.WOOD_DARK):
    m.use("blades")
    box(m, blade, (0.02, 0.0, 0.0), (0.06, 2.0 * radius, 0.2))
    box(m, blade, (0.02, 0.0, 0.0), (0.06, 0.6 * radius, 0.3))
    m.use("hub", smooth=True)
    cyl(m, C.BLACK, (0.0, 0.0, 0.0), (0.45, 0.0, 0.0), 0.2, 0.05, seg=14)


# ----------------------------------------------------------------------------
# Sopwith Camel (British, player aircraft)
# ----------------------------------------------------------------------------
def build_camel(m):
    xu, cu, hu, tu, zu = 0.5, 1.5, 4.25, 0.8, 1.2
    xl, cl, hl, tl, zl = 0.25, 1.1, 2.7, 0.85, 0.15
    m.use("fuselage", smooth=True)
    fuselage(m, C.LINEN_DARK, [(2.45, 0.18, 0.2, 0.45), (2.1, 0.42, 0.42, 0.45), (1.5, 0.5, 0.52, 0.45),
                               (0.7, 0.47, 0.5, 0.45), (-0.4, 0.42, 0.45, 0.46), (-1.5, 0.33, 0.36, 0.48),
                               (-2.5, 0.2, 0.22, 0.52), (-3.4, 0.08, 0.1, 0.62)])
    m.use("engine", smooth=True)
    fuselage(m, C.ENGINE, [(1.0, 0.56, 0.56, 0.45), (1.8, 0.56, 0.56, 0.45),
                           (2.25, 0.5, 0.5, 0.45), (2.55, 0.28, 0.28, 0.45)])
    m.use("details", bevel=0.02)
    box(m, C.BLACK, (0.35, 0.0, 0.94), (0.9, 0.5, 0.06))              # cockpit opening
    box(m, C.BROWN_LEATHER, (0.2, 0.0, 0.84), (0.5, 0.4, 0.16))       # pilot seat
    box(m, C.GLASS, (1.0, 0.0, 1.08), (0.05, 0.42, 0.28), (0, rad0(-18), 0))  # windscreen
    m.use("wings")
    wing(m, C.LINEN, hu, cu, tu, xu, zu, thick=0.12)
    wing(m, C.LINEN, hl, cl, tl, xl, zl, thick=0.12)
    for y in (-2.9, 2.9):
        _roundel(m, wing_chord_x(xu, cu, tu, hu, y) + 0.1, y, zu + 0.055 * cu * (1 - 0.6 * abs(y) / hu))
    m.use("struts", bevel=0.0)
    for y in (-2.2, -1.3, 1.3, 2.2):
        xlo = wing_chord_x(xl, cl, tl, hl, y)
        xup = wing_chord_x(xu, cu, tu, hu, y)
        beam(m, C.WOOD_DARK, (xlo, y, zl + 0.04), (xup, y, zu - 0.04), 0.03, seg=6)
    for s in (-1, 1):
        beam(m, C.WOOD_DARK, (0.3, s * 0.55, 0.92), (wing_chord_x(xu, cu, tu, hu, 0.9), s * 0.9, zu - 0.04), 0.03, seg=6)
        for (ya, yb) in [(1.3, 2.2), (2.2, 1.3)]:
            beam(m, C.STEEL_LIGHT, (wing_chord_x(xu, cu, tu, hu, s * ya), s * ya, zu - 0.03),
                 (wing_chord_x(xl, cl, tl, hl, s * yb), s * yb, zl + 0.03), 0.008, seg=3)
    _gun_pair(m, 1.35, 0.98, y=0.22, length=0.9)
    _tail(m, -3.2, -3.1, 0.5, 2.9, 1.1, C.LINEN, C.LINEN_DARK)
    _gear(m, 0.3, 0.6, -0.6, 0.38, 0.14, legs_from_z=0.0, spread=0.25)


def rad0(deg):
    return math.radians(deg)


def build_camel_prop(m):
    _prop(m, 1.3)


# ----------------------------------------------------------------------------
# Fokker Dr.I triplane (German)
# ----------------------------------------------------------------------------
def build_fokker_dr1(m):
    m.use("fuselage", smooth=True)
    fuselage(m, C.DOPE_RED, [(2.4, 0.18, 0.2, 0.42), (2.0, 0.42, 0.44, 0.42), (1.2, 0.46, 0.48, 0.42),
                             (0.0, 0.42, 0.44, 0.44), (-1.2, 0.3, 0.34, 0.44), (-2.2, 0.18, 0.2, 0.46),
                             (-2.9, 0.08, 0.09, 0.5)])
    m.use("engine", smooth=True)
    fuselage(m, C.ENGINE, [(1.0, 0.6, 0.6, 0.42), (1.7, 0.6, 0.6, 0.42),
                           (2.2, 0.52, 0.52, 0.42), (2.5, 0.3, 0.3, 0.42)])
    m.use("details", bevel=0.02)
    box(m, C.BLACK, (0.3, 0.0, 0.92), (0.8, 0.5, 0.05))
    for s in (-1, 1):   # Iron-cross style fuselage markings
        box(m, C.BLACK, (0.3, s * 0.455, 0.44), (0.26, 0.02, 0.06))
        box(m, C.BLACK, (0.3, s * 0.455, 0.44), (0.06, 0.02, 0.26))
    m.use("wings")
    for z in (1.35, 0.7, 0.05):
        wing(m, C.DOPE_RED, 3.6, 1.1, 0.9, 0.45, z, thick=0.1)
    m.use("struts", bevel=0.0)
    for y in (-2.9, -1.8, -0.7, 0.7, 1.8, 2.9):
        xs = wing_chord_x(0.45, 1.1, 0.9, 3.6, y)
        for (za, zb) in [(0.05, 0.7), (0.7, 1.35)]:
            beam(m, C.WOOD_DARK, (xs, y, za + 0.04), (xs, y, zb - 0.04), 0.025, seg=6)
    _gun_pair(m, 0.75, 0.9, y=0.2, length=0.8)
    _tail(m, -2.85, -2.7, 0.45, 2.4, 1.0, C.DOPE_RED, C.DOPE_RED)
    _gear(m, 0.3, 0.55, -0.6, 0.36, 0.14, legs_from_z=0.0, spread=0.25)


def build_fokker_prop(m):
    _prop(m, 1.2)


# ----------------------------------------------------------------------------
# Albatros D.V (German fighter, camouflaged)
# ----------------------------------------------------------------------------
def build_albatros(m):
    rnd = random.Random(42)
    xu, cu, hu, tu, zu = 0.45, 1.25, 4.45, 0.85, 1.3
    xl, cl, hl, tl, zl = 0.3, 1.05, 3.95, 0.85, 0.12
    m.use("fuselage", smooth=True)
    fuselage(m, C.KHAKI_DARK, [(2.6, 0.25, 0.28, 0.45), (2.0, 0.42, 0.45, 0.42), (0.8, 0.46, 0.5, 0.52),
                               (-0.6, 0.42, 0.4, 0.42), (-1.8, 0.3, 0.32, 0.42), (-2.9, 0.15, 0.18, 0.45),
                               (-3.5, 0.07, 0.1, 0.52)])
    m.use("wings")
    wing(m, C.KHAKI, hu, cu, tu, xu, zu, thick=0.12)
    wing(m, C.KHAKI, hl, cl, tl, xl, zl, thick=0.12)
    m.use("camo", smooth=True)
    palette = [(0.22, 0.28, 0.18), (0.36, 0.38, 0.26), (0.30, 0.22, 0.15)]
    for _ in range(16):   # mottled camouflage on the upper wing top
        y = rnd.uniform(-hu * 0.92, hu * 0.92)
        cc = cu * (1 - (1 - tu) * abs(y) / hu)
        x = wing_chord_x(xu, cu, tu, hu, y) + rnd.uniform(-0.35, 0.35) * cc
        z = zu + 0.05 * cu * (1 - 0.6 * abs(y) / hu) + 0.005
        sphere(m, rnd.choice(palette), (x, y, z), (rnd.uniform(0.25, 0.5), rnd.uniform(0.3, 0.6), 0.02),
               seg=8, rings=4)
    for s in (-1, 1):
        for _ in range(8):   # camouflage on fuselage flanks
            x = rnd.uniform(-2.5, 1.6)
            z = 0.5 + rnd.uniform(-0.15, 0.25)
            sphere(m, rnd.choice(palette), (x, s * 0.45, z), (rnd.uniform(0.2, 0.45), 0.02, rnd.uniform(0.12, 0.25)),
                   seg=8, rings=4)
    m.use("decals")
    for s in (-1, 1):
        box(m, C.BLACK, (0.4, s * 0.462, 0.5), (0.26, 0.02, 0.06))
        box(m, C.BLACK, (0.4, s * 0.462, 0.5), (0.06, 0.02, 0.26))
    m.use("struts", bevel=0.0)
    for y in (-3.0, -1.6, 1.6, 3.0):
        xlo = wing_chord_x(xl, cl, tl, hl, y)
        xup = wing_chord_x(xu, cu, tu, hu, y)
        beam(m, C.WOOD_DARK, (xlo, y, zl + 0.04), (xup, y, zu - 0.04), 0.03, seg=6)
    for s in (-1, 1):
        beam(m, C.WOOD_DARK, (0.5, s * 0.55, 1.02), (wing_chord_x(xu, cu, tu, hu, 0.9), s * 0.9, zu - 0.04), 0.03, seg=6)
    _gun_pair(m, 1.25, 1.08, y=0.2, length=0.9)
    _tail(m, -3.2, -3.0, 0.45, 2.2, 1.35, C.KHAKI, C.KHAKI_DARK)
    _gear(m, 0.2, 0.55, -0.6, 0.35, 0.14, legs_from_z=0.0, spread=0.3)


def build_albatros_prop(m):
    _prop(m, 1.3)


# ----------------------------------------------------------------------------
# Drachen observation balloon (German, tethered)
# ----------------------------------------------------------------------------
def build_balloon(m):
    a, b = 6.2, 1.95
    m.use("envelope", smooth=True)
    sphere(m, C.BALLOON, (0.0, 0.0, 0.0), (a, b, b), seg=24, rings=16)
    m.use("fins", bevel=0.02)
    for deg in (0, 120, 240):
        ang = math.radians(deg)
        centre = (-5.0, -math.sin(ang) * 1.0, math.cos(ang) * 1.0)
        box(m, C.RED, centre, (1.8, 0.05, 1.3), (ang, 0, 0))
    m.use("basket", bevel=0.05)
    box(m, C.BROWN_LEATHER, (0.0, 0.0, -2.7), (2.0, 1.0, 0.9))
    m.use("ropes")
    for x in (-1.0, 1.0):
        for y in (-0.5, 0.5):
            z = -b * math.sqrt(max(0.0, 1.0 - (x / a) ** 2 - (y / b) ** 2))
            beam(m, C.STEEL_LIGHT, (x, y, z), (x * 0.9, y * 0.9, -2.25), 0.012, seg=3)
