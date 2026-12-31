package com.ww1.game;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

/**
 * Game rules, physics and AI. Pure Java (no Android/GL types) so it can be tested on the JVM.
 * Angles are in degrees, positions in metres. Game space: +Y up, forward = -Z at yaw 0.
 */
final class Game {
    static final float G = 9.81f;
    static final float HALF = 140f;
    static final float TANK_MAX = 9f, TANK_REV = 4f, TANK_TURN = 58f, TANK_HP = 300f;
    static final float TANK_RADIUS = 2.6f;
    static final float PLANE_HP = 160f;
    static final float SHELL_SPEED = 150f;
    static final float MG_SPEED = 420f;
    static final float CAPTURE_TIME = 7f;
    static final int ENEMY_PLANES_WANTED = 4;

    enum Mode { TANK, PLANE }
    enum State { PLAYING, WON, LOST }

    /** One draw call request; the renderer turns it into a model matrix. */
    static final class Item {
        String mesh;
        float x, y, z, yaw, pitch, roll, spin;
        float scale = 1f;
        float r = 1f, g = 1f, b = 1f;
        float alpha = 1f;
        boolean unlit;
        float cull;
        boolean blend;
    }

    static final class Unit {
        String kind;          // "a7v", "ft17", "gun", "balloon", "fokker", "albatros"
        boolean enemy;
        boolean plane;
        boolean alive = true;
        float x, y, z, yaw, pitch, roll, turretYaw, speed, hp, maxHp, radius, centerY;
        float timer, burst, flash, cooldown, roam, phase, climb;
        String hull, turret, prop;
        float turretOffsetY, noseOffset, spin;
        int score;
    }

    static final class Shell {
        float x, y, z, vx, vy, vz, life, dmg;
        boolean friendly;
        float splash;
    }

    static final class Bullet {
        float x, y, z, vx, vy, vz, life, dmg;
        boolean friendly;
    }

    static final class Particle {
        String mesh;
        float x, y, z, vx, vy, vz;
        float age, life, s0, s1;
        float r, g, b, a0;
        boolean unlit, gravity, blend;
        float spin;
    }

    static final class Snapshot {
        String mode;
        boolean plane;
        float tankHp, tankMax, planeHp, planeMax;
        float speedKmh, altitude, throttle;
        boolean canBoard;
        String boardText;
        String[] objectives;
        boolean[] done;
        String message;
        String state;
        int score;
        float capture;
    }

    final Heightmap hm;
    final Level level;
    final Random rnd = new Random(1914);

    final List<Item> staticItems = new ArrayList<>();
    final List<float[]> soldiers = new ArrayList<>();      // x, y, z, enemy(1/0)
    final List<Unit> units = new ArrayList<>();
    final List<Shell> shells = new ArrayList<>();
    final List<Bullet> bullets = new ArrayList<>();
    final List<Particle> particles = new ArrayList<>();

    Mode mode = Mode.TANK;
    State state = State.PLAYING;

    // Player tank
    float tx, tz, ty, tyaw, tspeed, tpitch, troll, tReload, tankHp = TANK_HP;
    // Player plane
    float px, py, pz, pyaw, ppitch, proll, pspeed, planeHp = PLANE_HP, pReload, planeSpin;

    float camEx, camEy, camEz, camTx, camTy, camTz;
    float captureTimer;
    float msgTimer;
    String message = "";
    int score, kills;
    int tanksKilled, gunsKilled, balloonsKilled;
    float enemyPlaneRespawn = 3f;
    int enemyPlaneSpawnIndex;
    float soldierTimer = 2f;
    float time;

    Game(Heightmap hm, Level level) {
        this.hm = hm;
        this.level = level;
        buildStatics();
        spawnUnits();
        tx = level.playerTank[0];
        tz = level.playerTank[1];
        tyaw = level.playerTank[2];
        ty = hm.height(tx, tz);
        snapCamera();
    }

    private void buildStatics() {
        for (Level.Prop p : level.props) {
            Item it = new Item();
            it.mesh = p.model;
            it.x = p.x;
            it.y = p.y;
            it.z = p.z;
            it.yaw = p.yaw;
            it.scale = p.scale;
            it.cull = p.cullDist;
            staticItems.add(it);
            if (p.model.startsWith("soldier_")) {
                soldiers.add(new float[]{p.x, p.y, p.z, p.model.endsWith("german") ? 1f : 0f});
            }
        }
    }

    private void spawnUnits() {
        for (float[] s : level.enemyTanks) {
            Unit u = new Unit();
            u.kind = "a7v";
            u.enemy = true;
            u.hull = "tank_a7v_hull";
            u.turret = "tank_a7v_turret";
            u.turretOffsetY = 3.45f;
            u.hp = u.maxHp = 260f;
            u.radius = 3.4f;
            u.centerY = 1.6f;
            u.score = 250;
            place(u, s[0], s[1], s[2]);
            units.add(u);
        }
        for (float[] s : level.alliedTanks) {
            Unit u = new Unit();
            u.kind = "ft17";
            u.enemy = false;
            u.hull = "tank_ft17_hull";
            u.turret = "tank_ft17_turret";
            u.turretOffsetY = 2.1f;
            u.hp = u.maxHp = 170f;
            u.radius = 2.2f;
            u.centerY = 1.2f;
            u.timer = 2f + rnd.nextFloat() * 2f;
            place(u, s[0], s[1], s[2]);
            units.add(u);
        }
        for (float[] s : level.enemyGuns) {
            Unit u = new Unit();
            u.kind = "gun";
            u.enemy = true;
            u.hull = "artillery_field_gun";
            u.hp = u.maxHp = 120f;
            u.radius = 2.4f;
            u.centerY = 1.2f;
            u.score = 200;
            u.timer = 4f + rnd.nextFloat() * 3f;
            place(u, s[0], s[1], s[2]);
            units.add(u);
        }
        for (float[] b : level.balloons) {
            Unit u = new Unit();
            u.kind = "balloon";
            u.enemy = true;
            u.hull = "balloon_drachen";
            u.hp = u.maxHp = 90f;
            u.radius = 4.5f;
            u.centerY = 0f;
            u.score = 300;
            u.x = b[0];
            u.y = b[1];
            u.z = b[2];
            u.phase = rnd.nextFloat() * 6f;
            units.add(u);
        }
    }

    private void place(Unit u, float x, float z, float yaw) {
        u.x = x;
        u.z = z;
        u.y = hm.height(x, z);
        u.yaw = yaw;
        u.turretYaw = yaw;
    }

    // ------------------------------------------------------------------
    // Main step
    // ------------------------------------------------------------------
    void update(float dt) {
        dt = Math.min(dt, 0.05f);
        time += dt;
        msgTimer = Math.max(0f, msgTimer - dt);
        if (msgTimer <= 0f && state == State.PLAYING) {
            message = "";
        }
        updateParticles(dt);
        if (state != State.PLAYING) {
            updateCamera(dt);
            return;
        }
        if (Input.modeRequest) {
            Input.modeRequest = false;
            toggleMode();
        }
        if (mode == Mode.TANK) {
            updateTank(dt);
        } else {
            updatePlane(dt);
        }
        updateSoldiers(dt);
        updateUnits(dt);
        updateEnemyPlaneRespawn(dt);
        updateShells(dt);
        updateBullets(dt);
        updateObjectives(dt);
        updateCamera(dt);
    }

    private void say(String s, float seconds) {
        message = s;
        msgTimer = seconds;
    }

    private boolean nearHangar() {
        float[] h = level.hangar;
        return MathUtil.dist2d(tx, tz, h[0], h[1]) < h[2] + 10f;
    }

    private void toggleMode() {
        if (mode == Mode.TANK) {
            if (nearHangar()) {
                boardPlane();
            } else {
                say("Uçağa binmek için hangara yaklaş", 2f);
            }
        } else {
            if (canLand()) {
                landPlane();
            } else {
                say("İniş için havaalanında yavaşla", 2f);
            }
        }
    }

    private boolean canLand() {
        float[] a = level.airfield;
        return py - hm.height(px, pz) < 5f && pspeed < 38f
                && MathUtil.dist2d(px, pz, a[0], a[1]) < a[2] + 20f;
    }

    private void boardPlane() {
        mode = Mode.PLANE;
        float[] s = level.playerPlane;
        px = s[0];
        pz = s[1];
        py = hm.height(px, pz) + 1.1f;
        pyaw = s[2];
        ppitch = 0f;
        proll = 0f;
        pspeed = 30f;
        planeHp = PLANE_HP;
        say("Uçak havalandı! Hava savaşı başlıyor", 3f);
    }

    private void landPlane() {
        mode = Mode.TANK;
        tx = px;
        tz = pz;
        tyaw = pyaw;
        tspeed = 0f;
        ty = hm.height(tx, tz);
        say("Uçak indi, tank hazır", 2.5f);
    }

    private void planeCrashed() {
        mode = Mode.TANK;
        tx = px;
        tz = pz;
        tyaw = pyaw;
        tspeed = 0f;
        ty = hm.height(tx, tz);
        explode(px, py, pz, 4.5f);
        say("Uçağın düştü! Tank kontrolüne geçildi", 3f);
    }

    // ------------------------------------------------------------------
    // Player tank
    // ------------------------------------------------------------------
    private void updateTank(float dt) {
        float mx = Input.moveX;
        float my = Input.moveY;
        float target = my > 0f ? my * TANK_MAX : my * TANK_REV;
        tspeed += (target - tspeed) * Math.min(1f, dt * 1.6f);
        float steer = 0.4f + 0.6f * MathUtil.clamp(Math.abs(tspeed) / 4f, 0f, 1f);
        tyaw = MathUtil.wrapDeg(tyaw - mx * TANK_TURN * steer * dt);
        float fx = -(float) Math.sin(Math.toRadians(tyaw));
        float fz = -(float) Math.cos(Math.toRadians(tyaw));
        float nx = tx + fx * tspeed * dt;
        float nz = tz + fz * tspeed * dt;
        for (Level.Prop p : level.props) {
            if (p.radius <= 0f) continue;
            float dx = nx - p.x;
            float dz = nz - p.z;
            if (Math.abs(dx) > 12f || Math.abs(dz) > 12f) continue;
            float d = (float) Math.sqrt(dx * dx + dz * dz);
            float min = p.radius + TANK_RADIUS;
            if (d < min && d > 1e-4f) {
                nx = p.x + dx / d * min;
                nz = p.z + dz / d * min;
                tspeed *= 0.6f;
            }
        }
        tx = MathUtil.clamp(nx, -HALF + 4f, HALF - 4f);
        tz = MathUtil.clamp(nz, -HALF + 4f, HALF - 4f);
        ty = hm.height(tx, tz);
        float pitchT = (float) Math.toDegrees(hm.slopeAlong(tx, tz, fx, fz, 2f));
        float rollT = (float) Math.toDegrees(hm.slopeAlong(tx, tz, -fz, fx, 1.2f));
        tpitch = MathUtil.lerp(tpitch, pitchT, Math.min(1f, dt * 6f));
        troll = MathUtil.lerp(troll, rollT, Math.min(1f, dt * 6f));

        tReload -= dt;
        if (Input.fire && tReload <= 0f) {
            tReload = 1.6f;
            float mxp = tx + fx * 4.6f;
            float myp = ty + 2.1f;
            float mzp = tz + fz * 4.6f;
            Shell s = new Shell();
            s.x = mxp;
            s.y = myp;
            s.z = mzp;
            s.vx = fx * SHELL_SPEED;
            s.vy = 2.2f;
            s.vz = fz * SHELL_SPEED;
            s.life = 5f;
            s.dmg = 110f;
            s.splash = 2.5f;
            s.friendly = true;
            shells.add(s);
            puff(mxp, myp, mzp, 0.9f, 1.0f, 0.85f, 0.3f, false, 0.25f, 1.5f, 0.45f);
        }
        if (tankHp < TANK_HP * 0.35f && rnd.nextFloat() < dt * 2f) {
            puff(tx, ty + 2.5f, tz, 0.3f, 0.3f, 0.3f, 0.7f, false, 0.6f, 2.2f, 2.5f);
        }
    }

    // ------------------------------------------------------------------
    // Player plane (Sopwith Camel)
    // ------------------------------------------------------------------
    private void updatePlane(float dt) {
        float mx = Input.moveX;
        float my = Input.moveY;
        ppitch = MathUtil.clamp(ppitch + my * 55f * dt, -70f, 70f);
        proll = MathUtil.lerp(proll, mx * 55f, Math.min(1f, dt * 3f));
        float factor = MathUtil.clamp(pspeed / 60f, 0.3f, 1.2f);
        pyaw = MathUtil.wrapDeg(pyaw - proll * 1.1f * factor * dt);
        float throttle = MathUtil.clamp(Input.throttle, 0f, 1f);
        float tgt = 35f + throttle * 80f - (float) Math.sin(Math.toRadians(ppitch)) * 25f;
        pspeed += (tgt - pspeed) * Math.min(1f, dt * 0.7f);

        float p = (float) Math.toRadians(ppitch);
        float y = (float) Math.toRadians(pyaw);
        float fx = -(float) Math.sin(y) * (float) Math.cos(p);
        float fy = (float) Math.sin(p);
        float fz = -(float) Math.cos(y) * (float) Math.cos(p);
        px += fx * pspeed * dt;
        py += fy * pspeed * dt;
        pz += fz * pspeed * dt;
        if (pspeed < 45f) {
            py -= (45f - pspeed) * 0.25f * dt;
        }
        px = MathUtil.clamp(px, -HALF + 4f, HALF - 4f);
        pz = MathUtil.clamp(pz, -HALF + 4f, HALF - 4f);
        py = Math.min(py, 380f);   // ceiling
        float ground = hm.height(px, pz);
        if (py < ground + 1.0f) {
            boolean crash = ppitch < -22f || ppitch > 16f || Math.abs(proll) > 40f || pspeed > 110f;
            if (crash) {
                planeHp = 0f;
                planeCrashed();
                return;
            }
            py = ground + 1.0f;
            ppitch = MathUtil.lerp(ppitch, 0f, Math.min(1f, dt * 3f));
            pspeed *= (1f - 0.25f * dt);
        }
        if (planeHp < PLANE_HP * 0.35f && rnd.nextFloat() < dt * 3f) {
            puff(px, py, pz, 0.3f, 0.3f, 0.3f, 0.8f, false, 0.4f, 2.0f, 2.2f);
        }

        pReload -= dt;
        planeSpin = (planeSpin + dt * 1500f) % 360f;
        if (Input.fire && pReload <= 0f) {
            pReload = 0.075f;
            Bullet b = new Bullet();
            b.x = px + fx * 3.2f;
            b.y = py + fy * 3.2f;
            b.z = pz + fz * 3.2f;
            b.vx = fx * MG_SPEED;
            b.vy = fy * MG_SPEED;
            b.vz = fz * MG_SPEED;
            b.life = 0.9f;
            b.dmg = 12f;
            b.friendly = true;
            bullets.add(b);
        }
    }

    // ------------------------------------------------------------------
    // Infantry snipers in the trenches
    // ------------------------------------------------------------------
    private void updateSoldiers(float dt) {
        soldierTimer -= dt;
        if (soldierTimer > 0f || mode != Mode.TANK || soldiers.isEmpty()) return;
        soldierTimer = 1.8f + rnd.nextFloat() * 1.5f;
        float[] pick = null;
        float best = 1e9f;
        for (int k = 0; k < 6; k++) {
            float[] s = soldiers.get(rnd.nextInt(soldiers.size()));
            float d = MathUtil.dist2d(s[0], s[2], tx, tz);
            if (d < 80f && d < best && s[3] > 0.5f) {
                best = d;
                pick = s;
            }
        }
        if (pick == null) return;
        float sx = pick[0];
        float sy = pick[1] + 1.4f;
        float sz = pick[2];
        float ex = tx, ey = ty + 1.6f, ez = tz;
        float dx = ex - sx, dy = ey - sy, dz = ez - sz;
        float len = (float) Math.sqrt(dx * dx + dy * dy + dz * dz);
        Bullet b = new Bullet();
        b.x = sx;
        b.y = sy;
        b.z = sz;
        b.vx = dx / len * 260f;
        b.vy = dy / len * 260f;
        b.vz = dz / len * 260f;
        b.life = 1.2f;
        b.dmg = 1.6f;
        b.friendly = false;
        bullets.add(b);
    }

    // ------------------------------------------------------------------
    // Enemy and allied units
    // ------------------------------------------------------------------
    private float targetX() {
        return mode == Mode.TANK ? tx : px;
    }

    private float targetY() {
        return mode == Mode.TANK ? ty : py;
    }

    private float targetZ() {
        return mode == Mode.TANK ? tz : pz;
    }

    private void updateUnits(float dt) {
        for (Unit u : units) {
            if (u.flash > 0f) u.flash = Math.max(0f, u.flash - dt);
            if (!u.alive) continue;
            switch (u.kind) {
                case "a7v": updateA7V(u, dt); break;
                case "ft17": updateFt17(u, dt); break;
                case "gun": updateGun(u, dt); break;
                case "fokker":
                case "albatros": updateEnemyPlane(u, dt); break;
                default: break;
            }
            if (u.hp < u.maxHp * 0.35f && !u.plane && rnd.nextFloat() < dt * 1.5f) {
                puff(u.x, u.y + 2f, u.z, 0.25f, 0.25f, 0.25f, 0.7f, false, 0.6f, 2.5f, 2.4f);
            }
        }
    }

    private static float yawTo(float fx, float fz, float tx2, float tz2) {
        return (float) Math.toDegrees(Math.atan2(-(tx2 - fx), -(tz2 - fz)));
    }

    private void groundUnit(Unit u, float dt, float fx, float fz) {
        u.y = hm.height(u.x, u.z);
        float pitchT = (float) Math.toDegrees(hm.slopeAlong(u.x, u.z, fx, fz, 2f));
        float rollT = (float) Math.toDegrees(hm.slopeAlong(u.x, u.z, -fz, fx, 1.2f));
        u.pitch = MathUtil.lerp(u.pitch, pitchT, Math.min(1f, dt * 4f));
        u.roll = MathUtil.lerp(u.roll, rollT, Math.min(1f, dt * 4f));
    }

    private void updateA7V(Unit u, float dt) {
        float ex = targetX(), ez = targetZ();
        float d = MathUtil.dist2d(u.x, u.z, ex, ez);
        float desired = yawTo(u.x, u.z, ex, ez);
        float diff = MathUtil.angleDiff(desired, u.yaw);
        if (d < 150f) {
            u.yaw = MathUtil.wrapDeg(u.yaw + MathUtil.clamp(diff, -25f * dt, 25f * dt));
            u.turretYaw = desired;
            u.timer -= dt;
            if (u.timer <= 0f && mode == Mode.TANK && Math.abs(diff) < 40f) {
                u.timer = 5.0f + rnd.nextFloat() * 1.5f;
                fireAtPlayer(u, 14f, 2.0f);
            }
        }
        float fx = -(float) Math.sin(Math.toRadians(u.yaw));
        float fz = -(float) Math.cos(Math.toRadians(u.yaw));
        if (d > 70f && Math.abs(diff) < 30f) {
            u.x = MathUtil.clamp(u.x + fx * 1.3f * dt, -HALF + 5f, HALF - 5f);
            u.z = MathUtil.clamp(u.z + fz * 1.3f * dt, -HALF + 5f, HALF - 5f);
        }
        groundUnit(u, dt, fx, fz);
    }

    private void updateFt17(Unit u, float dt) {
        // Allied tank: advance toward the enemy trench, shelling the nearest enemy in range.
        Unit best = null;
        float bestD = 1e9f;
        for (Unit e : units) {
            if (!e.alive || !e.enemy || e.plane) continue;
            float d = MathUtil.dist2d(u.x, u.z, e.x, e.z);
            if (d < bestD) {
                bestD = d;
                best = e;
            }
        }
        float fx = -(float) Math.sin(Math.toRadians(u.yaw));
        float fz = -(float) Math.cos(Math.toRadians(u.yaw));
        if (best != null && bestD < 150f) {
            float desired = yawTo(u.x, u.z, best.x, best.z);
            float diff = MathUtil.angleDiff(desired, u.yaw);
            u.yaw = MathUtil.wrapDeg(u.yaw + MathUtil.clamp(diff, -30f * dt, 30f * dt));
            u.turretYaw = desired;
            u.timer -= dt;
            if (u.timer <= 0f && Math.abs(diff) < 25f) {
                u.timer = 4f + rnd.nextFloat() * 2f;
                Shell s = new Shell();
                float sx = u.x + fx * 2.8f, sy = u.y + 2.2f, sz = u.z + fz * 2.8f;
                float T = Math.max(1.4f, bestD / 120f);
                float ax = best.x + rnd.nextFloat() * 4f - 2f;
                float az = best.z + rnd.nextFloat() * 4f - 2f;
                s.x = sx;
                s.y = sy;
                s.z = sz;
                s.vx = (ax - sx) / T;
                s.vy = (best.y + best.centerY - sy) / T + 0.5f * G * T;
                s.vz = (az - sz) / T;
                s.life = T + 1f;
                s.dmg = 90f;
                s.splash = 2.5f;
                s.friendly = true;
                shells.add(s);
            }
        } else if (u.z > -34f) {
            u.x = MathUtil.clamp(u.x + fx * 2.4f * dt, -HALF + 5f, HALF - 5f);
            u.z = MathUtil.clamp(u.z + fz * 2.4f * dt, -HALF + 5f, HALF - 5f);
        }
        groundUnit(u, dt, fx, fz);
    }

    private void updateGun(Unit u, float dt) {
        float ex = targetX(), ez = targetZ();
        float d = MathUtil.dist2d(u.x, u.z, ex, ez);
        float desired = yawTo(u.x, u.z, ex, ez);
        float diff = MathUtil.angleDiff(desired, u.yaw);
        u.yaw = MathUtil.wrapDeg(u.yaw + MathUtil.clamp(diff, -20f * dt, 20f * dt));
        u.timer -= dt;
        if (u.timer <= 0f && d < 300f && mode == Mode.TANK) {
            u.timer = 9f + rnd.nextFloat() * 3f;
            float fx = -(float) Math.sin(Math.toRadians(u.yaw));
            float fz = -(float) Math.cos(Math.toRadians(u.yaw));
            float sx = u.x + fx * 3.6f, sy = u.y + 1.6f, sz = u.z + fz * 3.6f;
            float T = 3.2f;
            float ax = tx + rnd.nextFloat() * 16f - 8f;
            float az = tz + rnd.nextFloat() * 16f - 8f;
            Shell s = new Shell();
            s.x = sx;
            s.y = sy;
            s.z = sz;
            s.vx = (ax - sx) / T;
            s.vy = (ty - sy) / T + 0.5f * G * T;
            s.vz = (az - sz) / T;
            s.life = T + 1f;
            s.dmg = 30f;
            s.splash = 4.5f;
            s.friendly = false;
            shells.add(s);
            // warning disc on the expected impact point
            Particle w = new Particle();
            w.mesh = "fx_disc";
            w.x = ax;
            w.y = hm.height(ax, az) + 0.05f;
            w.z = az;
            w.life = T;
            w.s0 = 0.5f;
            w.s1 = 4.5f;
            w.r = 0.9f;
            w.g = 0.15f;
            w.b = 0.1f;
            w.a0 = 0.45f;
            w.unlit = true;
            w.blend = true;
            particles.add(w);
        }
        u.y = hm.height(u.x, u.z);
    }

    /** Artillery-style shot at the player's tank; flight time depends on distance. */
    private void fireAtPlayer(Unit u, float spread, float splash) {
        float fx = -(float) Math.sin(Math.toRadians(u.yaw));
        float fz = -(float) Math.cos(Math.toRadians(u.yaw));
        float sx = u.x + fx * 4.2f, sy = u.y + 1.9f, sz = u.z + fz * 4.2f;
        float ax = tx + rnd.nextFloat() * spread - spread * 0.5f;
        float az = tz + rnd.nextFloat() * spread - spread * 0.5f;
        float dist = MathUtil.dist2d(sx, sz, ax, az);
        float flight = MathUtil.clamp(dist / 120f, 1.2f, 3.0f);
        Shell s = new Shell();
        s.x = sx;
        s.y = sy;
        s.z = sz;
        s.vx = (ax - sx) / flight;
        s.vy = (ty + 1.2f - sy) / flight + 0.5f * G * flight;
        s.vz = (az - sz) / flight;
        s.life = flight + 1f;
        s.dmg = 32f;
        s.splash = splash;
        s.friendly = false;
        shells.add(s);
        puff(sx, sy, sz, 0.8f, 0.8f, 0.75f, 0.6f, false, 0.4f, 1.6f, 0.5f);
    }

    private void updateEnemyPlane(Unit u, float dt) {
        u.plane = true;
        boolean attacking = false;
        float ex = targetX(), ey = targetY() + 25f, ez = targetZ();
        float d = MathUtil.dist3(u.x, u.y, u.z, ex, ey, ez);
        if (d < 340f && u.hp > 0f) {
            attacking = true;
        }
        float desiredYaw;
        if (attacking) {
            desiredYaw = yawTo(u.x, u.z, ex, ez);
        } else {
            u.roam += dt;
            desiredYaw = u.yaw + 14f * dt * 0f + 16f * (float) Math.sin(u.roam * 0.15f + u.phase);
            if (Math.abs(u.x) > 150f || Math.abs(u.z + 60f) > 170f) {
                desiredYaw = yawTo(u.x, u.z, 0f, -80f);
            }
        }
        float diff = MathUtil.angleDiff(desiredYaw, u.yaw);
        float turn = MathUtil.clamp(diff, -62f * dt, 62f * dt);
        u.yaw = MathUtil.wrapDeg(u.yaw + turn);
        u.roll = MathUtil.lerp(u.roll, MathUtil.clamp(-diff * 0.6f, -40f, 40f), Math.min(1f, dt * 3f));
        float targetAlt = attacking ? targetY() + 28f : 70f;
        u.pitch = MathUtil.lerp(u.pitch, MathUtil.clamp((targetAlt - u.y) * 0.8f, -18f, 18f), Math.min(1f, dt * 2f));
        float p = (float) Math.toRadians(u.pitch);
        float y = (float) Math.toRadians(u.yaw);
        float fx = -(float) Math.sin(y) * (float) Math.cos(p);
        float fy = (float) Math.sin(p);
        float fz = -(float) Math.cos(y) * (float) Math.cos(p);
        float spd = 58f;
        u.x += fx * spd * dt;
        u.y += fy * spd * dt;
        u.z += fz * spd * dt;
        u.y = MathUtil.clamp(u.y, hm.height(u.x, u.z) + 12f, 160f);
        u.spin = (u.spin + dt * 1500f) % 360f;

        u.cooldown -= dt;
        if (attacking && d < 230f && Math.abs(diff) < 10f && u.cooldown <= 0f) {
            if (u.burst <= 0f) {
                u.burst = 6f;
                u.cooldown = 2.2f;
            }
            u.burst -= 1f;
            u.cooldown = u.burst > 0f ? 0.11f : 2.2f;
            float spreadDeg = (rnd.nextFloat() - 0.5f) * 3f;
            float yy = (float) Math.toRadians(u.yaw + spreadDeg);
            float dx = -(float) Math.sin(yy), dz = -(float) Math.cos(yy);
            Bullet b = new Bullet();
            b.x = u.x + fx * 3.0f;
            b.y = u.y + fy * 3.0f;
            b.z = u.z + fz * 3.0f;
            b.vx = dx * MG_SPEED * (float) Math.cos(p);
            b.vy = fy * MG_SPEED;
            b.vz = dz * MG_SPEED * (float) Math.cos(p);
            b.life = 0.9f;
            b.dmg = mode == Mode.TANK ? 4f : 6f;
            b.friendly = false;
            bullets.add(b);
        }
    }

    private void updateEnemyPlaneRespawn(float dt) {
        int alive = 0;
        for (Unit u : units) {
            if (u.plane && u.alive) alive++;
        }
        enemyPlaneRespawn -= dt;
        if (alive < ENEMY_PLANES_WANTED && enemyPlaneRespawn <= 0f && !level.enemyPlaneSpawns.isEmpty()) {
            enemyPlaneRespawn = 9f;
            float[] s = level.enemyPlaneSpawns.get(enemyPlaneSpawnIndex % level.enemyPlaneSpawns.size());
            enemyPlaneSpawnIndex++;
            Unit u = new Unit();
            boolean albatros = (enemyPlaneSpawnIndex & 1) == 0;
            u.kind = albatros ? "albatros" : "fokker";
            u.enemy = true;
            u.plane = true;
            u.hull = albatros ? "plane_albatros_d5" : "plane_fokker_dr1";
            u.prop = albatros ? "plane_albatros_d5_prop" : "plane_fokker_dr1_prop";
            u.noseOffset = albatros ? 2.6f : 2.5f;
            u.hp = u.maxHp = albatros ? 70f : 60f;
            u.radius = 3.2f;
            u.centerY = 0f;
            u.score = 150;
            u.x = s[0];
            u.y = s[1];
            u.z = s[2];
            u.yaw = rnd.nextFloat() * 360f;
            u.phase = rnd.nextFloat() * 6f;
            units.add(u);
        }
        // forget dead units to keep the list short
        for (int i = units.size() - 1; i >= 0; i--) {
            Unit u = units.get(i);
            if (!u.alive && u.plane && u.flash <= 0f) units.remove(i);
        }
    }

    // ------------------------------------------------------------------
    // Projectiles
    // ------------------------------------------------------------------
    private void updateShells(float dt) {
        for (int i = shells.size() - 1; i >= 0; i--) {
            Shell s = shells.get(i);
            float ox = s.x, oy = s.y, oz = s.z;
            s.vy -= G * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.z += s.vz * dt;
            s.life -= dt;
            boolean done = false;
            boolean hitSomething = false;
            if (s.friendly) {
                for (Unit u : units) {
                    if (!u.alive || !u.enemy) continue;
                    float cy = u.y + u.centerY;
                    float r = u.radius + 0.5f;
                    if (MathUtil.segPointDist(ox, oy, oz, s.x, s.y, s.z, u.x, cy, u.z) < r) {
                        damageUnit(u, s.dmg);
                        explode(s.x, s.y, s.z, 3.2f);
                        done = true;
                        hitSomething = true;
                        break;
                    }
                }
            } else {
                if (mode == Mode.TANK) {
                    float cy = ty + 1.6f;
                    if (MathUtil.segPointDist(ox, oy, oz, s.x, s.y, s.z, tx, cy, tz) < TANK_RADIUS + 0.8f) {
                        damageTank(s.dmg);
                        explode(s.x, s.y, s.z, 3.0f);
                        done = true;
                        hitSomething = true;
                    }
                }
            }
            if (!done && s.y < hm.height(s.x, s.z)) {
                explode(s.x, hm.height(s.x, s.z), s.z, hitSomething ? 2.5f : 3.4f);
                if (s.splash > 0f) splashDamage(s.x, s.z, s.splash, s.dmg * 0.5f, s.friendly);
                done = true;
            }
            if (done || s.life <= 0f) {
                shells.remove(i);
            }
        }
    }

    private void splashDamage(float x, float z, float radius, float dmg, boolean friendly) {
        if (friendly) {
            for (Unit u : units) {
                if (!u.alive || !u.enemy || u.plane) continue;
                if (MathUtil.dist2d(u.x, u.z, x, z) < radius + u.radius) damageUnit(u, dmg);
            }
        } else if (mode == Mode.TANK && MathUtil.dist2d(tx, tz, x, z) < radius + TANK_RADIUS) {
            damageTank(dmg);
        }
    }

    private void updateBullets(float dt) {
        for (int i = bullets.size() - 1; i >= 0; i--) {
            Bullet b = bullets.get(i);
            float ox = b.x, oy = b.y, oz = b.z;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.z += b.vz * dt;
            b.life -= dt;
            boolean done = b.life <= 0f;
            if (!done && b.friendly) {
                for (Unit u : units) {
                    if (!u.alive || !u.enemy) continue;
                    float cy = u.y + u.centerY;
                    if (MathUtil.segPointDist(ox, oy, oz, b.x, b.y, b.z, u.x, cy, u.z) < u.radius) {
                        float dmg = b.dmg * (u.kind.equals("balloon") ? 1.2f : 1f);
                        damageUnit(u, dmg);
                        spark(b.x, b.y, b.z);
                        done = true;
                        break;
                    }
                }
            } else if (!done) {
                if (mode == Mode.TANK) {
                    if (MathUtil.segPointDist(ox, oy, oz, b.x, b.y, b.z, tx, ty + 1.6f, tz) < TANK_RADIUS) {
                        damageTank(b.dmg);
                        done = true;
                    }
                } else if (MathUtil.segPointDist(ox, oy, oz, b.x, b.y, b.z, px, py, pz) < 2.6f) {
                    damagePlane(b.dmg);
                    done = true;
                }
            }
            if (!done && b.y < hm.height(b.x, b.z)) {
                done = true;
            }
            if (done) bullets.remove(i);
        }
    }

    private void damageTank(float d) {
        tankHp = Math.max(0f, tankHp - d);
        if (tankHp <= 0f && state == State.PLAYING) {
            state = State.LOST;
            explode(tx, ty + 1f, tz, 5f);
            say("Tankın imha edildi", 1e9f);
        }
    }

    private void damagePlane(float d) {
        if (mode != Mode.PLANE) return;
        planeHp = Math.max(0f, planeHp - d);
        if (planeHp <= 0f) {
            planeCrashed();
        }
    }

    private void damageUnit(Unit u, float d) {
        u.hp -= d;
        u.flash = 0.15f;
        if (u.hp <= 0f && u.alive) {
            u.alive = false;
            explode(u.x, u.y + 1.5f, u.z, u.plane ? 3.5f : 4.5f);
            score += u.score;
            kills++;
            if (u.kind.equals("a7v")) {
                tanksKilled++;
                say("Ağır tank imha edildi!", 2f);
            } else if (u.kind.equals("gun")) {
                gunsKilled++;
                say("Sahra topu susturuldu!", 2f);
            } else if (u.kind.equals("balloon")) {
                balloonsKilled++;
                say("Gözetleme balonu düştü!", 2f);
            } else {
                say("Düşman uçağı düşürüldü!", 2f);
            }
        } else if (u.enemy && !u.plane) {
            say("İsabet!", 0.6f);
        }
    }

    // ------------------------------------------------------------------
    // Objectives
    // ------------------------------------------------------------------
    private void updateObjectives(float dt) {
        if (tankHp <= 0f) return;
        float[] o = level.objective;
        boolean unlocked = tanksKilled >= 3 && gunsKilled >= 4;
        if (unlocked && MathUtil.dist2d(targetX(), targetZ(), o[0], o[1]) < o[2]) {
            captureTimer += dt;
            if (captureTimer >= CAPTURE_TIME) {
                state = State.WON;
                say("Düşman siperi ele geçirildi!", 1e9f);
            }
        } else {
            captureTimer = Math.max(0f, captureTimer - dt * 0.5f);
        }
    }

    // ------------------------------------------------------------------
    // Effects
    // ------------------------------------------------------------------
    private void puff(float x, float y, float z, float r, float g, float b, float alpha,
                      boolean unlit, float s0, float s1, float life) {
        Particle p = new Particle();
        p.mesh = "fx_puff";
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = (rnd.nextFloat() - 0.5f) * 1.2f;
        p.vy = 0.8f + rnd.nextFloat() * 1.2f;
        p.vz = (rnd.nextFloat() - 0.5f) * 1.2f;
        p.life = life;
        p.s0 = s0;
        p.s1 = s1;
        p.r = r;
        p.g = g;
        p.b = b;
        p.a0 = alpha;
        p.unlit = unlit;
        p.blend = true;
        particles.add(p);
    }

    private void spark(float x, float y, float z) {
        puff(x, y, z, 1.0f, 0.85f, 0.45f, 0.9f, true, 0.2f, 0.7f, 0.25f);
    }

    void explode(float x, float y, float z, float size) {
        for (int k = 0; k < 4; k++) {
            puff(x + (rnd.nextFloat() - 0.5f) * size, y + rnd.nextFloat() * size * 0.5f,
                    z + (rnd.nextFloat() - 0.5f) * size, 0.3f, 0.29f, 0.27f, 0.7f, false,
                    size * 0.5f, size * 2.4f, 1.8f + rnd.nextFloat());
        }
        puff(x, y, z, 1.0f, 0.62f, 0.2f, 0.95f, true, size * 0.6f, size * 1.5f, 0.5f);
        for (int k = 0; k < 6; k++) {
            Particle d = new Particle();
            d.mesh = "fx_debris";
            d.x = x;
            d.y = y;
            d.z = z;
            d.vx = (rnd.nextFloat() - 0.5f) * 12f;
            d.vy = 4f + rnd.nextFloat() * 9f;
            d.vz = (rnd.nextFloat() - 0.5f) * 12f;
            d.life = 1.6f + rnd.nextFloat();
            d.s0 = size * 0.22f;
            d.s1 = size * 0.22f;
            d.r = 0.32f;
            d.g = 0.26f;
            d.b = 0.2f;
            d.a0 = 1f;
            d.gravity = true;
            d.spin = rnd.nextFloat() * 360f;
            particles.add(d);
        }
    }

    private void updateParticles(float dt) {
        for (int i = particles.size() - 1; i >= 0; i--) {
            Particle p = particles.get(i);
            p.age += dt;
            if (p.age >= p.life) {
                particles.remove(i);
                continue;
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.z += p.vz * dt;
            if (p.gravity) {
                p.vy -= G * dt;
                float gh = hm.height(p.x, p.z);
                if (p.y < gh) {
                    p.y = gh;
                    p.vy = -p.vy * 0.3f;
                    p.vx *= 0.5f;
                    p.vz *= 0.5f;
                }
            } else {
                p.vx *= (1f - 0.8f * dt);
                p.vz *= (1f - 0.8f * dt);
                p.vy *= (1f - 0.5f * dt);
            }
            p.spin += dt * 120f;
        }
    }

    // ------------------------------------------------------------------
    // Camera and snapshot
    // ------------------------------------------------------------------
    private void snapCamera() {
        updateCamera(1f);
    }

    private void updateCamera(float dt) {
        float eX, eY, eZ, tX, tY, tZ;
        if (mode == Mode.TANK) {
            float fx = -(float) Math.sin(Math.toRadians(tyaw));
            float fz = -(float) Math.cos(Math.toRadians(tyaw));
            eX = tx - fx * 11f;
            eY = ty + 5.2f;
            eZ = tz - fz * 11f;
            tX = tx + fx * 9f;
            tY = ty + 1.2f;
            tZ = tz + fz * 9f;
        } else {
            float p = (float) Math.toRadians(ppitch);
            float y = (float) Math.toRadians(pyaw);
            float fx = -(float) Math.sin(y) * (float) Math.cos(p);
            float fy = (float) Math.sin(p);
            float fz = -(float) Math.cos(y) * (float) Math.cos(p);
            eX = px - fx * 15f;
            eY = py - fy * 15f + 4.2f;
            eZ = pz - fz * 15f;
            tX = px + fx * 8f;
            tY = py + fy * 8f;
            tZ = pz + fz * 8f;
        }
        float k = dt >= 1f ? 1f : Math.min(1f, dt * 7f);
        camEx = MathUtil.lerp(camEx, eX, k);
        camEy = MathUtil.lerp(camEy, eY, k);
        camEz = MathUtil.lerp(camEz, eZ, k);
        camTx = MathUtil.lerp(camTx, tX, k);
        camTy = MathUtil.lerp(camTy, tY, k);
        camTz = MathUtil.lerp(camTz, tZ, k);
    }

    /** Dynamic draw list for this frame (units, player vehicle, projectiles, effects). */
    List<Item> dynamicItems() {
        List<Item> out = new ArrayList<>();
        if (mode == Mode.TANK) {
            out.add(item("tank_mk4", tx, ty, tz, tyaw, tpitch, troll, 0f, 1f, 1f, 1f));
        } else {
            out.add(item("plane_camel", px, py, pz, pyaw, ppitch, proll, 0f, 1f, 1f, 1f));
            float p = (float) Math.toRadians(ppitch);
            float y = (float) Math.toRadians(pyaw);
            float fx = -(float) Math.sin(y) * (float) Math.cos(p);
            float fy = (float) Math.sin(p);
            float fz = -(float) Math.cos(y) * (float) Math.cos(p);
            out.add(item("plane_camel_prop", px + fx * 2.45f, py + fy * 2.45f, pz + fz * 2.45f,
                    pyaw, ppitch, proll, planeSpin, 1f, 1f, 1f));
        }
        for (Unit u : units) {
            if (!u.alive && u.plane && u.flash <= 0f) continue;
            float tint = u.flash > 0f ? 1.6f : 1f;
            if (!u.alive) {
                tint = 0.45f;   // wreck
            }
            if (u.kind.equals("fokker") || u.kind.equals("albatros")) {
                out.add(item(u.hull, u.x, u.y, u.z, u.yaw, u.pitch, u.roll, 0f, tint, tint, tint));
                float p = (float) Math.toRadians(u.pitch);
                float y = (float) Math.toRadians(u.yaw);
                float fx = -(float) Math.sin(y) * (float) Math.cos(p);
                float fy = (float) Math.sin(p);
                float fz = -(float) Math.cos(y) * (float) Math.cos(p);
                out.add(item(u.prop, u.x + fx * u.noseOffset, u.y + fy * u.noseOffset, u.z + fz * u.noseOffset,
                        u.yaw, u.pitch, u.roll, u.spin, 1f, 1f, 1f));
            } else if (u.kind.equals("balloon")) {
                float sway = (float) Math.sin(time * 0.6f + u.phase) * 4f;
                out.add(item(u.hull, u.x, u.y, u.z, sway, 0f, 0f, 0f, tint, tint, tint));
            } else if (u.kind.equals("a7v") || u.kind.equals("ft17")) {
                out.add(item(u.hull, u.x, u.y, u.z, u.yaw, u.pitch, u.roll, 0f, tint, tint, tint));
                out.add(item(u.turret, u.x, u.y + u.turretOffsetY, u.z, u.turretYaw, 0f, 0f, 0f, tint, tint, tint));
            } else {
                out.add(item(u.hull, u.x, u.y, u.z, u.yaw, 0f, 0f, 0f, tint, tint, tint));
            }
        }
        for (Shell s : shells) {
            Item it = item("shell_projectile", s.x, s.y, s.z, 0f, 0f, 0f, 0f, 1f, 1f, 1f);
            aimAlong(it, s.vx, s.vy, s.vz);
            out.add(it);
        }
        for (Bullet b : bullets) {
            Item it = item("fx_tracer", b.x, b.y, b.z, 0f, 0f, 0f, 0f, 1f, 0.9f, 0.5f);
            it.unlit = true;
            aimAlong(it, b.vx, b.vy, b.vz);
            it.scale = 1.5f;
            out.add(it);
        }
        for (Particle p : particles) {
            Item it = new Item();
            it.mesh = p.mesh;
            it.x = p.x;
            it.y = p.y;
            it.z = p.z;
            float t = p.age / p.life;
            float s = MathUtil.lerp(p.s0, p.s1, t);
            it.scale = s;
            it.spin = p.spin;
            it.r = p.r;
            it.g = p.g;
            it.b = p.b;
            it.alpha = p.a0 * (1f - t);
            it.unlit = p.unlit;
            it.blend = p.blend;
            if (p.mesh.equals("fx_debris")) {
                it.alpha = 1f;
                it.yaw = p.spin;
                it.pitch = p.spin * 0.7f;
            }
            if (p.mesh.equals("fx_disc")) {
                it.alpha = p.a0 * (1f - t * 0.8f);
                it.pitch = -90f;
            }
            out.add(it);
        }
        return out;
    }

    private static Item item(String mesh, float x, float y, float z, float yaw, float pitch, float roll,
                             float spin, float r, float g, float b) {
        Item it = new Item();
        it.mesh = mesh;
        it.x = x;
        it.y = y;
        it.z = z;
        it.yaw = yaw;
        it.pitch = pitch;
        it.roll = roll;
        it.spin = spin;
        it.r = r;
        it.g = g;
        it.b = b;
        return it;
    }

    /** For models built along +X: orient so that +X points along the velocity. */
    private static void aimAlong(Item it, float vx, float vy, float vz) {
        float horiz = (float) Math.sqrt(vx * vx + vz * vz);
        it.yaw = (float) Math.toDegrees(Math.atan2(-vz, vx));
        it.pitch = 0f;
        it.roll = (float) Math.toDegrees(Math.atan2(vy, Math.max(horiz, 1e-4f)));
    }

    Snapshot snapshot() {
        Snapshot s = new Snapshot();
        s.plane = mode == Mode.PLANE;
        s.mode = s.plane ? "UÇAK" : "TANK";
        s.tankHp = tankHp;
        s.tankMax = TANK_HP;
        s.planeHp = planeHp;
        s.planeMax = PLANE_HP;
        s.speedKmh = s.plane ? pspeed * 3.6f : Math.abs(tspeed) * 3.6f;
        s.altitude = s.plane ? py - hm.height(px, pz) : 0f;
        s.throttle = Input.throttle;
        s.canBoard = mode == Mode.TANK && nearHangar();
        s.boardText = s.plane ? (canLand() ? "İN" : "İNİŞ YOK") : (nearHangar() ? "UÇAĞA BİN" : "HANGAR");
        boolean unlocked = tanksKilled >= 3 && gunsKilled >= 4;
        s.objectives = new String[]{
                "Ağır tank (A7V): " + Math.min(tanksKilled, 3) + " / 3",
                "Sahra topu: " + Math.min(gunsKilled, 4) + " / 4",
                "Balon (bonus): " + Math.min(balloonsKilled, 3) + " / 3",
                unlocked ? "Siperi ele geçir (7 sn tut): " + (int) (captureTimer / CAPTURE_TIME * 100f) + "%"
                        : "Siperi ele geçirmek için önce tank ve topları yok et"
        };
        s.done = new boolean[]{tanksKilled >= 3, gunsKilled >= 4, balloonsKilled >= 3, state == State.WON};
        s.message = message;
        s.state = state.name();
        s.score = score;
        s.capture = captureTimer / CAPTURE_TIME;
        return s;
    }
}
