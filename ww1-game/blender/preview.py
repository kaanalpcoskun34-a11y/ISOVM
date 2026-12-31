"""Render one preview PNG per model with Cycles (CPU). Used only to review the models."""
import math
import os

import bpy
from mathutils import Vector


def _world_bounds(objs):
    pts = []
    for ob in objs:
        for c in ob.bound_box:
            pts.append(ob.matrix_world @ Vector(c))
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def render_previews(all_objs, outdir, res=(960, 640), samples=24):
    os.makedirs(outdir, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.image_settings.file_format = "PNG"
    world = bpy.data.worlds.new("preview_world")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.62, 0.66, 0.72, 1.0)
    bg.inputs["Strength"].default_value = 1.0
    scene.world = world
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy = 3.5
    sun_ob = bpy.data.objects.new("sun", sun)
    bpy.context.scene.collection.objects.link(sun_ob)
    sun_ob.rotation_euler = (math.radians(50), 0, math.radians(35))
    cam_data = bpy.data.cameras.new("cam")
    cam_data.lens = 38
    cam = bpy.data.objects.new("cam", cam_data)
    bpy.context.scene.collection.objects.link(cam)
    scene.camera = cam

    names = list(all_objs.keys())
    for name in names:
        for other, objs in all_objs.items():
            for ob in objs:
                ob.hide_render = other != name
                ob.hide_viewport = other != name
        objs = all_objs[name]
        lo, hi = _world_bounds(objs)
        center = (lo + hi) * 0.5
        size = max((hi - lo).length * 0.5, 0.5)
        direction = Vector((-0.9, -1.25, 0.55)).normalized()
        cam.location = center + direction * size * 2.4
        look = (center - cam.location).normalized()
        cam.rotation_euler = look.to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(outdir, name + ".png")
        bpy.ops.render.render(write_still=True)
        print("[preview]", name)
    for other, objs in all_objs.items():
        for ob in objs:
            ob.hide_render = False
            ob.hide_viewport = False
