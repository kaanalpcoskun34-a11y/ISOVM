package com.ww1.game;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/** Parsed level.json written by the Blender build (props plus gameplay anchors). */
final class Level {
    static final class Prop {
        final String model;
        final float x, y, z, yaw, scale;
        final float radius;     // collision radius for vehicles, 0 = none
        final float cullDist;   // skip drawing beyond this distance
        Prop(String model, float x, float y, float z, float yaw, float scale, float radius, float cull) {
            this.model = model;
            this.x = x;
            this.y = y;
            this.z = z;
            this.yaw = yaw;
            this.scale = scale;
            this.radius = radius;
            this.cullDist = cull;
        }
    }

    final float size;
    final List<Prop> props = new ArrayList<>();
    float[] playerTank;          // x, z, yaw
    float[] playerPlane;         // x, z, yaw
    float[] airfield;            // x, z, r
    float[] hangar;              // x, z, r
    float[] objective;           // x, z, r
    final List<float[]> alliedTanks = new ArrayList<>();   // x, z, yaw
    final List<float[]> enemyTanks = new ArrayList<>();    // x, z, yaw
    final List<float[]> enemyGuns = new ArrayList<>();     // x, z, yaw
    final List<float[]> balloons = new ArrayList<>();      // x, y, z
    final List<float[]> enemyPlaneSpawns = new ArrayList<>(); // x, y, z

    private Level(float size) {
        this.size = size;
    }

    static Level parse(InputStream in) throws IOException {
        String text = new String(Assets.readAll(in), "UTF-8");
        try {
            JSONObject root = new JSONObject(text);
            Level lv = new Level((float) root.getDouble("size"));
            JSONArray props = root.getJSONArray("props");
            for (int i = 0; i < props.length(); i++) {
                JSONObject p = props.getJSONObject(i);
                String m = p.getString("m");
                lv.props.add(new Prop(m,
                        (float) p.getDouble("x"), (float) p.getDouble("y"), (float) p.getDouble("z"),
                        (float) p.getDouble("yaw"), (float) p.getDouble("s"),
                        collisionRadius(m), cullDistance(m)));
            }
            JSONObject s = root.getJSONObject("spawns");
            lv.playerTank = xzyaw(s.getJSONObject("player_tank"));
            lv.playerPlane = xzyaw(s.getJSONObject("player_plane"));
            lv.airfield = xzr(s.getJSONObject("airfield"));
            lv.hangar = xzr(s.getJSONObject("hangar"));
            lv.objective = xzr(s.getJSONObject("objective"));
            readList(s.getJSONArray("allied_tanks"), lv.alliedTanks, true);
            readList(s.getJSONArray("enemy_tanks"), lv.enemyTanks, true);
            readList(s.getJSONArray("enemy_guns"), lv.enemyGuns, true);
            readList(s.getJSONArray("balloons"), lv.balloons, false);
            readList(s.getJSONArray("enemy_plane_spawns"), lv.enemyPlaneSpawns, false);
            return lv;
        } catch (org.json.JSONException e) {
            throw new IOException("bad level.json: " + e.getMessage(), e);
        }
    }

    private static float[] xzyaw(JSONObject o) throws org.json.JSONException {
        return new float[]{(float) o.getDouble("x"), (float) o.getDouble("z"), (float) o.optDouble("yaw", 0.0)};
    }

    private static float[] xzr(JSONObject o) throws org.json.JSONException {
        return new float[]{(float) o.getDouble("x"), (float) o.getDouble("z"), (float) o.optDouble("r", 0.0)};
    }

    private static void readList(JSONArray arr, List<float[]> out, boolean hasYaw) throws org.json.JSONException {
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.getJSONObject(i);
            if (hasYaw) {
                out.add(xzyaw(o));
            } else if (o.has("y")) {
                out.add(new float[]{(float) o.getDouble("x"), (float) o.getDouble("y"), (float) o.getDouble("z")});
            } else {
                out.add(new float[]{(float) o.getDouble("x"), 0f, (float) o.getDouble("z")});
            }
        }
    }

    static float collisionRadius(String model) {
        switch (model) {
            case "dead_tree_a": return 0.7f;
            case "dead_tree_b": return 0.6f;
            case "dead_stump": return 0.5f;
            case "ruin_house": return 4.6f;
            case "bunker_pillbox": return 2.8f;
            case "hangar": return 6.0f;
            case "artillery_field_gun": return 1.8f;
            case "ammo_crate": return 0.6f;
            default: return 0f;
        }
    }

    static float cullDistance(String model) {
        switch (model) {
            case "barbed_wire": return 110f;
            case "sandbag_wall": return 150f;
            case "soldier_british":
            case "soldier_german": return 120f;
            case "ammo_crate": return 150f;
            case "dead_tree_a":
            case "dead_tree_b":
            case "dead_stump": return 220f;
            case "ruin_house":
            case "hangar":
            case "flag_british":
            case "flag_german": return 300f;
            default: return 240f;
        }
    }
}
