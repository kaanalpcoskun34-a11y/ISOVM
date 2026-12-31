"""Build every WWI model, the battlefield terrain and the level layout, then export.

Run from the repo root with Blender in background mode:
    blender -b --factory-startup -P ww1-game/blender/build_all.py -- \
        --out ww1-game/app/src/main/assets --blend ww1-game/models/ww1_models.blend

Outputs (into --out):
    models/*.wwm        one file per model (see ww1_lib.py for the format)
    world/terrain.wwm   battlefield mesh with vertex colours
    world/heightmap.wwh height samples used by the game for driving and flying
    world/level.json    prop placement and spawn points
"""
import argparse
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import bpy  # noqa: E402

import ww1_lib as L  # noqa: E402
import vehicles  # noqa: E402
import props  # noqa: E402
import terrain  # noqa: E402

try:
    import aircraft  # noqa: E402
except ImportError:  # pragma: no cover - aircraft is optional during development
    aircraft = None


def parse_args():
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--out", required=True)
    p.add_argument("--blend", default=None)
    p.add_argument("--only", default=None, help="comma separated model names")
    p.add_argument("--no-world", action="store_true")
    p.add_argument("--preview", default=None, help="directory for review PNGs")
    return p.parse_args(argv)


def model_registry():
    reg = [
        ("tank_mk4", vehicles.build_mk4),
        ("tank_ft17_hull", vehicles.build_ft17_hull),
        ("tank_ft17_turret", vehicles.build_ft17_turret),
        ("tank_a7v_hull", vehicles.build_a7v_hull),
        ("tank_a7v_turret", vehicles.build_a7v_turret),
        ("artillery_field_gun", vehicles.build_field_gun),
        ("soldier_british", lambda m: props.build_soldier(m, "british")),
        ("soldier_german", lambda m: props.build_soldier(m, "german")),
        ("sandbag_wall", props.build_sandbag_wall),
        ("barbed_wire", props.build_barbed_wire),
        ("dead_tree_a", lambda m: props.build_tree(m, seed=11, height=7.5, trunk=0.32, branches=5)),
        ("dead_tree_b", lambda m: props.build_tree(m, seed=23, height=5.2, trunk=0.26, branches=4)),
        ("dead_stump", lambda m: props.build_tree(m, seed=37, height=1.6, trunk=0.3, branches=2)),
        ("ruin_house", props.build_ruin_house),
        ("bunker_pillbox", props.build_bunker),
        ("hangar", props.build_hangar),
        ("flag_british", lambda m: props.build_flag(m, "british")),
        ("flag_german", lambda m: props.build_flag(m, "german")),
        ("ammo_crate", props.build_ammo_crate),
        ("shell_projectile", props.build_shell),
        ("fx_puff", props.build_fx_puff),
        ("fx_debris", props.build_fx_debris),
        ("fx_tracer", props.build_fx_tracer),
        ("fx_disc", props.build_fx_disc),
    ]
    if aircraft is not None:
        reg += [
            ("plane_camel", aircraft.build_camel),
            ("plane_camel_prop", aircraft.build_camel_prop),
            ("plane_fokker_dr1", aircraft.build_fokker_dr1),
            ("plane_fokker_dr1_prop", aircraft.build_fokker_prop),
            ("plane_albatros_d5", aircraft.build_albatros),
            ("plane_albatros_d5_prop", aircraft.build_albatros_prop),
            ("balloon_drachen", aircraft.build_balloon),
        ]
    return reg


def main():
    args = parse_args()
    os.makedirs(os.path.join(args.out, "models"), exist_ok=True)
    os.makedirs(os.path.join(args.out, "world"), exist_ok=True)
    t0 = time.time()
    L.clear_scene()
    L._MATS.clear()

    only = set(args.only.split(",")) if args.only else None
    report = []
    all_objs = {}
    for name, fn in model_registry():
        if only and name not in only:
            continue
        m = L.Model(name)
        fn(m)
        objs = m.finalize()
        tris, verts, chunks = L.export_objects(objs, os.path.join(args.out, "models", name + ".wwm"))
        all_objs[name] = objs
        report.append((name, tris, verts, chunks))
        print("[model] %-24s tris=%6d verts=%6d chunks=%d" % (name, tris, verts, chunks))

    if not args.no_world and only is None:
        all_objs.update(terrain.build_world(args.out, report))

    if args.preview:
        import preview
        preview.render_previews(all_objs, args.preview)

    if args.blend:
        terrain.showcase_layout(all_objs)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.blend))
        print("[blend] saved", args.blend)
    print("[done] %d models in %.1fs" % (len(report), time.time() - t0))


if __name__ == "__main__":
    main()
