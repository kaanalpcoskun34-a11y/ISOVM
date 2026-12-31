"""Ground vehicles and artillery. Forward = +X, up = +Z, left = +Y (metres)."""
import math

from ww1_lib import (C, box, cyl, beam, lathe, loft, prism_xz, track_belt, wheel,
                     rivets_row, sphere, xf, rad)


def build_mk4(m):
    """British Mark IV 'male' rhomboid heavy tank (player vehicle)."""
    H = [(-3.0, 0.0), (2.2, 0.0), (3.9, 1.2), (2.0, 2.4), (-2.2, 2.4), (-3.9, 1.2)]
    Hin = [(x * 0.84, 1.2 + (z - 1.2) * 0.84) for (x, z) in H]

    m.use("hull", smooth=False)
    prism_xz(m, C.OLIVE, Hin, -1.35, 1.35)
    # Deck plates and engine louvres
    m.use("details", bevel=0.04)
    for x in [-3.0, -2.6, -2.2, -1.8, -1.4]:
        box(m, C.BLACK, (x, 0.0, 2.24), (0.22, 0.9, 0.05))
    for (x, y) in [(0.9, 0.55), (0.9, -0.55), (-0.2, 0.0)]:
        cyl(m, C.STEEL_DARK, (x, y, 2.20), (x, y, 2.36), 0.32, 0.30, seg=14)
    for y in (-0.6, 0.6):
        cyl(m, C.STEEL, (-2.4, y, 2.2), (-2.4, y, 3.0), 0.09, 0.08, seg=8)
        cyl(m, C.STEEL_DARK, (-2.4, y, 3.0), (-2.4, y, 3.12), 0.11, 0.11, seg=8)
    # Front hull with machine-gun slits
    box(m, C.STEEL, (3.35, 0.0, 1.35), (0.35, 1.3, 1.3))
    for y in (-0.5, 0.0, 0.5):
        box(m, C.BLACK, (3.55, y, 1.45), (0.1, 0.22, 0.18))
    # Side sponsons with 57 mm guns
    for s in (-1, 1):
        box(m, C.KHAKI_DARK, (0.3, s * 2.22, 1.25), (2.4, 0.5, 1.0))
        box(m, C.STEEL_DARK, (0.95, s * 2.5, 1.25), (0.45, 0.25, 0.5))
        cyl(m, C.STEEL_DARK, (1.1, s * 2.5, 1.25), (3.5, s * 2.5, 1.25), 0.08, 0.075, seg=10)
        cyl(m, C.STEEL_DARK, (3.5, s * 2.5, 1.25), (3.62, s * 2.5, 1.25), 0.12, 0.12, seg=10)
    # Tail with tail wheels
    box(m, C.STEEL, (-4.35, 0.0, 0.95), (0.5, 2.2, 0.25))
    for y in (-1.15, 1.15):
        wheel(m, C.RUBBER, C.STEEL, (-4.35, y, 0.5), 0.5, 0.28, spokes=6)
    rivets_row(m, C.STEEL_LIGHT, (-3.4, -1.7, 2.45), (2.8, -1.7, 2.45), 14, r=0.03)
    rivets_row(m, C.STEEL_LIGHT, (-3.4, 1.7, 2.45), (2.8, 1.7, 2.45), 14, r=0.03)

    # Continuous track belts with transverse links (both sides)
    m.use("tracks", smooth=False)
    track_belt(m, C.OLIVE_DARK, C.STEEL_DARK, H, 1.3, 2.0, spacing=0.28, link_len=0.2, link_t=0.12)
    track_belt(m, C.OLIVE_DARK, C.STEEL_DARK, H, -2.0, -1.3, spacing=0.28, link_len=0.2, link_t=0.12)


def build_ft17_hull(m):
    """French Renault FT-17 light tank hull (allied support vehicle)."""
    poly = [(-1.7, 0.25), (1.7, 0.25), (2.0, 0.6), (2.0, 1.3), (1.7, 1.6),
            (-1.7, 1.6), (-2.0, 1.3), (-2.0, 0.6)]
    m.use("hull")
    box(m, C.KHAKI_DARK, (0.0, 0.0, 1.05), (3.3, 1.1, 0.95))
    box(m, C.KHAKI_DARK, (0.25, 0.0, 1.8), (2.9, 1.25, 0.55))
    # Sloped nose
    loft(m, C.KHAKI_DARK,
         [[(1.6, -0.55, 0.45), (1.6, 0.55, 0.45), (1.6, 0.55, 1.6), (1.6, -0.55, 1.6)],
          [(2.0, -0.42, 0.8), (2.0, 0.42, 0.8), (2.0, 0.42, 1.2), (2.0, -0.42, 1.2)]])
    # Engine deck + exhaust
    box(m, C.STEEL_DARK, (-1.55, 0.0, 1.55), (0.7, 1.0, 0.28))
    cyl(m, C.STEEL, (-1.9, 0.3, 1.75), (-1.9, 0.3, 2.3), 0.06, 0.05, seg=8)
    cyl(m, C.STEEL, (-1.9, -0.3, 1.75), (-1.9, -0.3, 2.3), 0.06, 0.05, seg=8)
    # Turret race
    cyl(m, C.STEEL_DARK, (0.1, 0.0, 2.1), (0.1, 0.0, 2.2), 0.55, 0.52, seg=18)
    m.use("tracks")
    track_belt(m, C.OLIVE_DARK, C.STEEL_DARK, poly, 0.55, 0.9, spacing=0.22, link_len=0.14, link_t=0.08)
    track_belt(m, C.OLIVE_DARK, C.STEEL_DARK, poly, -0.9, -0.55, spacing=0.22, link_len=0.14, link_t=0.08)


def build_ft17_turret(m):
    """Turret for the FT-17 (origin = turret ring centre on hull roof)."""
    m.use("turret", smooth=True)
    lathe(m, C.KHAKI_DARK,
          [(0.0, 0.0), (0.7, 0.0), (0.78, 0.1), (0.86, 0.5), (0.78, 0.9),
           (0.5, 1.02), (0.0, 1.06)], seg=18, cap0=True, cap1=True)
    m.use("turret_details", bevel=0.03)
    box(m, C.STEEL_DARK, (0.85, 0.0, 0.42), (0.3, 0.52, 0.36))          # mantlet
    cyl(m, C.STEEL_DARK, (0.95, 0.0, 0.42), (2.0, 0.0, 0.42), 0.045, 0.04, seg=8)  # 37 mm gun
    cyl(m, C.STEEL, (0.0, 0.0, 1.06), (0.0, 0.0, 1.22), 0.2, 0.18, seg=10)  # cupola
    box(m, C.BLACK, (-0.25, 0.0, 1.22), (0.25, 0.25, 0.04))
    cyl(m, C.STEEL_DARK, (-0.5, 0.0, 0.5), (-0.5, 0.0, 0.6), 0.22, 0.22, seg=8)  # rear radio box


def build_a7v_hull(m):
    """German A7V heavy tank hull: long, boxy, tracks along both flanks."""
    poly = [(-3.6, 0.0), (3.6, 0.0), (4.0, 0.5), (4.0, 1.6), (3.6, 2.1),
            (-3.6, 2.1), (-4.0, 1.6), (-4.0, 0.5)]
    m.use("hull")
    box(m, C.FIELD_GREY, (-0.2, 0.0, 1.45), (7.6, 2.4, 2.5))
    loft(m, C.FIELD_GREY,
         [[(3.6, -1.2, 0.35), (3.6, 1.2, 0.35), (3.6, 1.2, 2.55), (3.6, -1.2, 2.55)],
          [(4.1, -0.95, 0.8), (4.1, 0.95, 0.8), (4.1, 0.95, 2.1), (4.1, -0.95, 2.1)]])
    box(m, C.FIELD_GREY, (0.0, 0.0, 3.05), (6.6, 2.2, 0.8))           # upper deck
    # Side armour plates and rivets
    m.use("details", bevel=0.05)
    for s in (-1, 1):
        for x in (-2.8, -1.2, 0.4, 2.0):
            box(m, C.FIELD_GREY, (x, s * 1.22, 1.5), (0.22, 0.12, 2.0))
        rivets_row(m, C.STEEL_LIGHT, (-3.5, s * 1.3, 0.85), (3.4, s * 1.3, 0.85), 16, r=0.035)
    # Top hatches, exhausts and rear tail wheel
    for (x, y) in [(-2.4, -0.7), (-2.4, 0.7), (2.2, -0.7), (2.2, 0.7)]:
        cyl(m, C.STEEL_DARK, (x, y, 3.45), (x, y, 3.55), 0.22, 0.2, seg=10)
    for y in (-0.5, 0.5):
        cyl(m, C.STEEL, (-3.2, y, 3.45), (-3.2, y, 3.95), 0.1, 0.09, seg=8)
    wheel(m, C.RUBBER, C.STEEL, (-4.45, 0.0, 0.55), 0.55, 0.45, spokes=6)
    m.use("tracks")
    track_belt(m, C.OLIVE_DARK, C.STEEL_DARK, poly, 1.25, 1.95, spacing=0.26, link_len=0.18, link_t=0.1)
    track_belt(m, C.OLIVE_DARK, C.STEEL_DARK, poly, -1.95, -1.25, spacing=0.26, link_len=0.18, link_t=0.1)


def build_a7v_turret(m):
    """Rotating forward casemate of the A7V (origin = centre of the deck)."""
    m.use("turret", bevel=0.14)
    box(m, C.FIELD_GREY, (0.0, 0.0, 0.5), (2.2, 2.0, 1.0))
    m.use("turret_gun")
    cyl(m, C.STEEL_DARK, (0.9, 0.0, 0.6), (2.5, 0.0, 0.6), 0.075, 0.065, seg=10)  # 57 mm
    box(m, C.STEEL_DARK, (1.0, 0.0, 0.6), (0.35, 0.5, 0.42))
    for y in (-0.55, 0.55):
        cyl(m, C.STEEL_DARK, (0.6, y, 0.85), (1.5, y, 0.85), 0.04, 0.04, seg=6)  # MG barrels
    box(m, C.BLACK, (0.1, 0.0, 1.02), (0.7, 1.2, 0.03))


def build_field_gun(m):
    """German 77 mm field gun on spoked wheels (static artillery emplacement)."""
    m.use("carriage", bevel=0.02)
    for y in (-1.05, 1.05):
        wheel(m, C.STEEL_DARK, C.WOOD, (0.0, y, 0.72), 0.72, 0.14, spokes=10)
    beam(m, C.STEEL_DARK, (0.0, -1.05, 0.72), (0.0, 1.05, 0.72), 0.05, seg=8)
    box(m, C.OLIVE, (-0.3, 0.0, 1.0), (1.6, 1.2, 0.2))
    for y in (-0.5, 0.5):
        box(m, C.OLIVE_DARK, (-0.3, y, 0.95), (1.6, 0.12, 0.28))
    for y in (-0.7, 0.7):
        beam(m, C.WOOD_DARK, (-0.3, y, 0.9), (-2.7, y * 0.45, 0.08), 0.06, seg=6)
    m.use("gun", bevel=0.0, smooth=True)
    cyl(m, C.STEEL_DARK, (0.0, 0.0, 1.25), (0.5, 0.0, 1.28), 0.22, 0.2, seg=14)
    cyl(m, C.STEEL, (0.3, 0.0, 1.27), (3.5, 0.0, 1.58), 0.1, 0.075, seg=14)
    cyl(m, C.STEEL, (3.5, 0.0, 1.58), (3.7, 0.0, 1.6), 0.09, 0.09, seg=12)  # muzzle brake
    cyl(m, C.STEEL_DARK, (0.0, 0.0, 0.92), (0.9, 0.0, 1.1), 0.07, 0.07, seg=8)  # recoil
    m.use("shield", bevel=0.03)
    box(m, C.OLIVE, (0.95, 0.0, 1.35), (0.08, 2.0, 1.25))
    m.use("ammo", bevel=0.02)
    box(m, C.WOOD, (-1.3, -1.25, 0.35), (0.9, 0.5, 0.5))
    box(m, C.WOOD_DARK, (-1.3, 1.25, 0.35), (0.9, 0.5, 0.5))
    for k in range(3):
        cyl(m, C.BRASS, (-1.5 + 0.25 * k, 1.25, 0.6), (-1.5 + 0.25 * k, 1.25, 0.78), 0.05, 0.05, seg=8)
