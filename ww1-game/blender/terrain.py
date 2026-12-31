"""Battlefield: terrain mesh with vertex colours, trenches, shell craters, placement of props.

World coordinates used by the game (metres): x = right, y = up, z = toward the rear of the
allied lines (player spawns at +z, enemy lines at -z).  The heightmap written for the game is
sampled from exactly the same height() function that shapes the terrain mesh.
"""
import array
import json
import math
import os
import random

import bmesh
from mathutils import noise

import ww1_lib as L
from ww1_lib import C

SIZE = 280.0
CELLS = 140
CELL = SIZE / CELLS
HALF = SIZE / 2.0

PLAYER_TRENCH = [(-135, 38), (-112, 42), (-96, 34), (-74, 41), (-50, 35), (-26, 42), (-4, 36),
                 (18, 43), (42, 35), (64, 41), (88, 34), (112, 40), (135, 37)]
ENEMY_TRENCH = [(-135, -52), (-110, -46), (-92, -55), (-70, -47), (-46, -54), (-22, -46), (2, -56),
                (26, -48), (50, -55), (74, -46), (98, -53), (122, -47), (135, -50)]
COMMS = [[(-30, 40), (-34, 70), (-28, 100)], [(38, 40), (42, 75), (36, 110)]]
TRENCH_LINES = [PLAYER_TRENCH, ENEMY_TRENCH] + COMMS
SEGMENTS = [(a, b) for line in TRENCH_LINES for a, b in zip(line[:-1], line[1:])]
FLAT_ZONES = [((-48.0, 112.0), 28.0)]   # airfield in front of the hangar


def _seg_dist(px, pz, a, b):
    ax, az = a
    bx, bz = b
    dx, dz = bx - ax, bz - az
    l2 = dx * dx + dz * dz
    t = 0.0 if l2 == 0 else max(0.0, min(1.0, ((px - ax) * dx + (pz - az) * dz) / l2))
    qx, qz = ax + dx * t, az + dz * t
    return math.hypot(px - qx, pz - qz)


def trench_distance(x, z):
    return min(_seg_dist(x, z, a, b) for a, b in SEGMENTS)


def _make_craters():
    rnd = random.Random(1914)
    craters = []
    for _ in range(330):   # no-man's-land, heavily shelled
        x = rnd.uniform(-136, 136)
        z = rnd.uniform(-44, 32)
        R = rnd.uniform(1.6, 4.8) * (1.6 if rnd.random() < 0.08 else 1.0)
        craters.append((x, z, R, R * rnd.uniform(0.3, 0.42)))
    for _ in range(170):   # scattered older craters elsewhere
        x = rnd.uniform(-136, 136)
        z = rnd.uniform(-136, 136)
        R = rnd.uniform(1.4, 3.6)
        craters.append((x, z, R, R * rnd.uniform(0.28, 0.4)))
    return craters


CRATERS = _make_craters()


def base_height(x, z):
    h = 1.9 * noise.fractal((x * 0.008, z * 0.008, 0.31), 0.5, 2.0, 4)
    h += 0.35 * noise.fractal((x * 0.05, z * 0.05, 1.7), 0.5, 2.0, 3)
    return h


def sample(x, z):
    """Returns (height, trench_distance, crater_state). crater_state: 0 none, 1 inside, 2 rim."""
    h = base_height(x, z)
    d = trench_distance(x, z)
    if d < 1.6:
        h -= 1.5 * max(0.0, 1.0 - (d / 1.6) ** 2)
    elif abs(d - 2.2) < 0.85:
        h += 0.62 * (1.0 - ((d - 2.2) / 0.85) ** 2)
    state = 0
    for (cx, cz, R, D) in CRATERS:
        dx = x - cx
        dz = z - cz
        if abs(dx) > R * 1.4 or abs(dz) > R * 1.4:
            continue
        r = math.hypot(dx, dz)
        if r < R:
            h -= D * (1.0 - (r / R) ** 2)
            state = 1
        elif r < R * 1.35:
            h += D * 0.18 * (1.0 - (r - R) / (0.35 * R))
            if state == 0:
                state = 2
    for (fc, fr) in FLAT_ZONES:
        dd = math.hypot(x - fc[0], z - fc[1])
        if dd < fr + 12.0:
            t = max(0.0, min(1.0, (dd - fr) / 12.0))
            h = h * t
    return h, d, state


def ground_colour(x, z, h, slope_up, d, state):
    g = noise.fractal((x * 0.03, z * 0.03, 2.2), 0.5, 2.0, 3)
    t = max(0.0, min(1.0, (g + 0.1) / 0.4))
    mud = (0.36, 0.31, 0.22)
    grass = (0.33, 0.36, 0.21)
    col = [mud[k] * (1 - t) + grass[k] * t for k in range(3)]
    if state == 1:
        col = [0.22, 0.18, 0.13]
    elif state == 2:
        col = [c * 0.7 + 0.46 * 0.3 for c in col]
    if d < 1.6:
        col = [0.25, 0.20, 0.14]
    if slope_up < 0.8:
        col = [c * 0.8 + 0.3 * 0.2 for c in col]
    for (fc, fr) in FLAT_ZONES:
        if math.hypot(x - fc[0], z - fc[1]) < fr:
            col = [0.30, 0.37, 0.21]
    n = 0.03 * noise.noise((x * 0.6, z * 0.6, 3.3))
    return tuple(max(0.0, min(1.0, c + n)) for c in col)


def build_terrain_object(m):
    N = CELLS
    H = [[0.0] * (N + 1) for _ in range(N + 1)]
    D = [[0.0] * (N + 1) for _ in range(N + 1)]
    S = [[0] * (N + 1) for _ in range(N + 1)]
    for j in range(N + 1):
        gz = -HALF + j * CELL
        for i in range(N + 1):
            gx = -HALF + i * CELL
            h, d, st = sample(gx, gz)
            H[j][i], D[j][i], S[j][i] = h, d, st
    m.use("ground", smooth=True)
    m.cur.keep_normals = True
    m.cur.mats.append(L._material((1.0, 1.0, 1.0)))
    m.cur.mat_map[(1.0, 1.0, 1.0)] = 0
    bm = m.cur.bm
    lay = bm.loops.layers.color.new("Col")
    verts = [[None] * (N + 1) for _ in range(N + 1)]
    cols = [[None] * (N + 1) for _ in range(N + 1)]
    for j in range(N + 1):
        gz = -HALF + j * CELL
        for i in range(N + 1):
            gx = -HALF + i * CELL
            h = H[j][i]
            gxl = max(0, min(N, i + 1)); gxr = max(0, min(N, i - 1))
            gzu = max(0, min(N, j + 1)); gzd = max(0, min(N, j - 1))
            dhdx = (H[j][gxl] - H[j][gxr]) / ((gxl - gxr) * CELL)
            dhdz = (H[gzu][i] - H[gzd][i]) / ((gzu - gzd) * CELL)
            ny = 1.0 / math.sqrt(1.0 + dhdx * dhdx + dhdz * dhdz)
            cols[j][i] = ground_colour(gx, gz, h, ny, D[j][i], S[j][i])
            verts[j][i] = bm.verts.new((-gz, -gx, h))   # game (gx, h, gz) -> blender (-gz, -gx, h)
    for j in range(N):
        for i in range(N):
            quad = [verts[j][i], verts[j][i + 1], verts[j + 1][i + 1], verts[j + 1][i]]
            e1 = quad[1].co - quad[0].co
            e2 = quad[2].co - quad[0].co
            if e1.cross(e2).z < 0:
                quad.reverse()
            f = bm.faces.new(quad)
            f.smooth = True
            f.material_index = 0
            for loop in f.loops:
                c = cols[0][0]
                # find grid indices from loop vertex
                vi = loop.vert
                ii, jj = _grid_index(vi, verts)
                cc = cols[jj][ii]
                loop[lay] = (cc[0], cc[1], cc[2], 1.0)
    return H


_GRID_CACHE = {}


def _grid_index(vert, verts):
    key = id(verts)
    if key not in _GRID_CACHE:
        _GRID_CACHE[key] = {id(v): (i, j) for j, row in enumerate(verts) for i, v in enumerate(row)}
    return _GRID_CACHE[key][id(vert)]


def write_heightmap(path, H):
    N = CELLS
    with open(path, "wb") as f:
        f.write(b"WWH1")
        f.write(array.array("I", [N]).tobytes())
        f.write(array.array("f", [SIZE]).tobytes())
        flat = array.array("f")
        for j in range(N + 1):
            flat.extend(H[j])
        f.write(flat.tobytes())


def yaw_for(dx, dz):
    """Yaw (degrees) so that a model's forward (-Z in game space) points along (dx, dz)."""
    return math.degrees(math.atan2(-dx, -dz))


def _seg_points(line, step):
    pts = []
    for (ax, az), (bx, bz) in zip(line[:-1], line[1:]):
        L_ = math.hypot(bx - ax, bz - az)
        n = max(1, int(L_ / step))
        tx, tz = (bx - ax) / L_, (bz - az) / L_
        for k in range(n):
            s = (k + 0.5) * L_ / n
            pts.append((ax + tx * s, az + tz * s, tx, tz))
    return pts


def build_level(out_dir, rnd):
    props = []
    spawns = {}

    def add(model, x, z, yaw=0.0, scale=1.0, lift=0.0):
        h, _, _ = sample(x, z)
        props.append({"m": model, "x": round(x, 2), "y": round(h + lift, 3), "z": round(z, 2),
                      "yaw": round(yaw, 1), "s": round(scale, 3)})

    # Sandbag walls on both parapets (player side faces enemy and vice versa)
    for line, facing in ((PLAYER_TRENCH, 1.0), (ENEMY_TRENCH, -1.0)):
        for (px, pz, tx, tz) in _seg_points(line, 9.0):
            nx, nz = -tz * facing, tx * facing
            add("sandbag_wall", px + nx * 2.2, pz + nz * 2.2, yaw_for(tx, tz), 1.0, lift=0.02)

    # Trench soldiers
    for (px, pz, tx, tz) in _seg_points(PLAYER_TRENCH, 14.0):
        add("soldier_british", px + rnd.uniform(-1, 1), pz - 0.6, yaw_for(0, -1), 1.0)
    for (px, pz, tx, tz) in _seg_points(ENEMY_TRENCH, 14.0):
        add("soldier_german", px + rnd.uniform(-1, 1), pz + 0.6, yaw_for(0, 1), 1.0)

    # Barbed wire rows in front of both lines (sections 6 m long, along X)
    for z0 in (24.0, -36.0):
        x = -134.0
        while x < 130.0:
            if rnd.random() < 0.6:
                add("barbed_wire", x, z0 + rnd.uniform(-1.5, 1.5), 90.0 * rnd.choice([0, 0.02]) + rnd.uniform(-4, 4), 1.0)
            x += 6.0

    # Trees and stumps away from the trenches
    kinds = ["dead_tree_a", "dead_tree_b", "dead_stump"]
    placed = 0
    tries = 0
    while placed < 70 and tries < 9000:
        tries += 1
        x = rnd.uniform(-HALF + 6, HALF - 6)
        z = rnd.uniform(-HALF + 6, HALF - 6)
        h, d, st = sample(x, z)
        if d < 9.0 or st != 0:
            continue
        if any(abs(x - fc[0]) < fr + 4 and abs(z - fc[1]) < fr + 4 for fc, fr in FLAT_ZONES):
            continue
        kind = rnd.choice(kinds)
        add(kind, x, z, rnd.uniform(0, 360), rnd.uniform(0.85, 1.25))
        placed += 1

    # Ruined houses and ammunition crates
    for (x, z) in [(-75, -8), (58, -6), (-20, 74), (105, -84), (-120, -98)]:
        add("ruin_house", x, z, rnd.uniform(0, 360), 1.0)
    for (x, z) in [(-40, -72), (62, -70)]:
        add("bunker_pillbox", x, z, 180.0, 1.0)
    for _ in range(12):
        (px, pz, tx, tz) = rnd.choice(_seg_points(PLAYER_TRENCH, 1.0))
        add("ammo_crate", px + rnd.uniform(-1.5, 1.5), pz + rnd.uniform(3.0, 4.0), rnd.uniform(0, 360), 1.0)
    for (x, z) in [(-60, -88), (-20, -93), (30, -90), (72, -86)]:
        add("artillery_field_gun", x, z, 180.0, 1.0)

    add("hangar", -48.0, 116.0, 90.0, 1.0)
    add("flag_british", -6.0, 46.0, 0.0, 1.0)
    add("flag_german", 6.0, -60.0, 0.0, 1.0)

    # Spawns and gameplay anchors
    spawns["player_tank"] = {"x": -18.0, "z": 98.0, "yaw": 0.0}
    spawns["player_plane"] = {"x": -48.0, "z": 96.0, "yaw": 0.0}
    spawns["airfield"] = {"x": -48.0, "z": 112.0, "r": 28.0}
    spawns["hangar"] = {"x": -48.0, "z": 116.0, "r": 6.0}
    spawns["allied_tanks"] = [{"x": x, "z": z, "yaw": 0.0} for (x, z) in [(-30, 52), (20, 56), (60, 50)]]
    spawns["enemy_tanks"] = [{"x": x, "z": z, "yaw": 180.0} for (x, z) in [(-50, -66), (10, -68), (60, -64)]]
    spawns["enemy_guns"] = [{"x": x, "z": z, "yaw": 180.0} for (x, z) in [(-60, -88), (-20, -93), (30, -90), (72, -86)]]
    spawns["balloons"] = [{"x": x, "y": y, "z": z} for (x, y, z) in [(-95, 62, -75), (80, 66, -72), (-8, 74, -102)]]
    spawns["enemy_plane_spawns"] = [{"x": x, "y": y, "z": z} for (x, y, z) in
                                    [(-120, 55, -92), (120, 60, -84), (0, 62, -130), (-150 + 20, 58, -40)]]
    spawns["objective"] = {"x": 6.0, "z": -50.0, "r": 10.0}
    spawns["enemy_trench_z"] = -50.0
    spawns["player_trench_z"] = 38.0
    return {"size": SIZE, "cell": CELL, "props": props, "spawns": spawns}


def build_world(out, report):
    rnd = random.Random(2024)
    m = L.Model("terrain")
    H = build_terrain_object(m)
    objs = m.finalize("terrain")
    tris, verts, chunks = L.export_objects(objs, os.path.join(out, "world", "terrain.wwm"))
    print("[world] terrain tris=%d verts=%d chunks=%d" % (tris, verts, chunks))
    write_heightmap(os.path.join(out, "world", "heightmap.wwh"), H)
    level = build_level(out, rnd)
    with open(os.path.join(out, "world", "level.json"), "w") as f:
        json.dump(level, f, separators=(",", ":"))
    print("[world] props=%d" % len(level["props"]))
    return {"terrain": objs}


def showcase_layout(all_objs):
    """Spread the models out in the .blend file so they can be inspected in Blender."""
    names = list(all_objs.keys())
    for k, name in enumerate(names):
        col, row = k % 6, k // 6
        for ob in all_objs[name]:
            ob.location.x += col * 16.0
            ob.location.y += -row * 16.0
