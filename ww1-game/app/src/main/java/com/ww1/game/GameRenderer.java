package com.ww1.game;

import android.content.Context;
import android.opengl.GLES20;
import android.opengl.GLSurfaceView;
import android.opengl.Matrix;

import java.io.IOException;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import javax.microedition.khronos.egl.EGLConfig;
import javax.microedition.khronos.opengles.GL10;

/** OpenGL ES 2.0 renderer. Owns the GL resources and turns Game items into draw calls. */
final class GameRenderer implements GLSurfaceView.Renderer {
    private static final float[] FOG = {0.66f, 0.64f, 0.58f};
    private static final float[] SUN = {0.46f, 0.81f, 0.36f};

    private final Context ctx;
    private final HudView hud;
    private final Map<String, Mesh> meshes = new HashMap<>();
    private final float[] proj = new float[16];
    private final float[] view = new float[16];
    private final float[] vp = new float[16];
    private final float[] model = new float[16];
    private final float[] mvp = new float[16];
    private final Game.Item terrainItem = new Game.Item();

    private Shader shader;
    private Heightmap hm;
    private Level level;
    private Game game;
    private long lastNs;
    private String loadError;

    GameRenderer(Context ctx, HudView hud) {
        this.ctx = ctx;
        this.hud = hud;
        terrainItem.mesh = "terrain";
    }

    @Override
    public void onSurfaceCreated(GL10 unused, EGLConfig config) {
        GLES20.glClearColor(FOG[0], FOG[1], FOG[2], 1f);
        GLES20.glEnable(GLES20.GL_DEPTH_TEST);
        shader = new Shader();
        try {
            hm = Heightmap.load(ctx.getAssets().open("world/heightmap.wwh"));
            level = Level.parse(ctx.getAssets().open("world/level.json"));
            game = new Game(hm, level);
        } catch (IOException | RuntimeException e) {
            loadError = "Yükleme hatası: " + e.getMessage();
        }
        lastNs = 0L;
    }

    @Override
    public void onSurfaceChanged(GL10 unused, int width, int height) {
        GLES20.glViewport(0, 0, width, height);
        Matrix.perspectiveM(proj, 0, 58f, width / (float) Math.max(1, height), 0.5f, 800f);
    }

    @Override
    public void onDrawFrame(GL10 unused) {
        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT | GLES20.GL_DEPTH_BUFFER_BIT);
        if (game == null) {
            hud.post(null, loadError);
            return;
        }
        long now = System.nanoTime();
        float dt = lastNs == 0L ? 0.016f : (now - lastNs) / 1e9f;
        lastNs = now;

        if (Input.restartRequest) {
            Input.restartRequest = false;
            game = new Game(hm, level);
        }
        game.update(dt);

        float ex = game.camEx, ey = game.camEy, ez = game.camEz;
        Matrix.setLookAtM(view, 0, ex, ey, ez, game.camTx, game.camTy, game.camTz, 0f, 1f, 0f);
        Matrix.multiplyMM(vp, 0, proj, 0, view, 0);

        GLES20.glUseProgram(shader.program);
        GLES20.glUniform3f(shader.uEye, ex, ey, ez);
        GLES20.glUniform3f(shader.uSun, SUN[0], SUN[1], SUN[2]);
        GLES20.glUniform3f(shader.uFogColor, FOG[0], FOG[1], FOG[2]);
        GLES20.glUniform1f(shader.uFogStart, 170f);
        GLES20.glUniform1f(shader.uFogEnd, 640f);

        GLES20.glDisable(GLES20.GL_BLEND);
        GLES20.glDepthMask(true);
        drawItem(terrainItem, ex, ey, ez);
        for (Game.Item it : game.staticItems) {
            drawItem(it, ex, ey, ez);
        }
        List<Game.Item> dynamic = game.dynamicItems();
        for (Game.Item it : dynamic) {
            if (!it.blend) drawItem(it, ex, ey, ez);
        }
        GLES20.glEnable(GLES20.GL_BLEND);
        GLES20.glBlendFunc(GLES20.GL_SRC_ALPHA, GLES20.GL_ONE_MINUS_SRC_ALPHA);
        GLES20.glDepthMask(false);
        for (Game.Item it : dynamic) {
            if (it.blend) drawItem(it, ex, ey, ez);
        }
        GLES20.glDepthMask(true);
        GLES20.glDisable(GLES20.GL_BLEND);

        hud.post(game.snapshot(), null);
    }

    private void drawItem(Game.Item it, float ex, float ey, float ez) {
        if (it.cull > 0f) {
            float dx = it.x - ex, dy = it.y - ey, dz = it.z - ez;
            if (dx * dx + dy * dy + dz * dz > it.cull * it.cull) return;
        }
        Mesh mesh = getMesh(it.mesh);
        if (mesh == null) return;
        Matrix.setIdentityM(model, 0);
        Matrix.translateM(model, 0, it.x, it.y, it.z);
        if (it.yaw != 0f) Matrix.rotateM(model, 0, it.yaw, 0f, 1f, 0f);
        if (it.pitch != 0f) Matrix.rotateM(model, 0, it.pitch, 1f, 0f, 0f);
        if (it.roll != 0f) Matrix.rotateM(model, 0, it.roll, 0f, 0f, 1f);
        if (it.spin != 0f) Matrix.rotateM(model, 0, it.spin, 1f, 0f, 0f);
        if (it.scale != 1f) Matrix.scaleM(model, 0, it.scale, it.scale, it.scale);
        Matrix.multiplyMM(mvp, 0, vp, 0, model, 0);
        GLES20.glUniformMatrix4fv(shader.uMVP, 1, false, mvp, 0);
        GLES20.glUniformMatrix4fv(shader.uModel, 1, false, model, 0);
        GLES20.glUniform3f(shader.uTint, it.r, it.g, it.b);
        GLES20.glUniform1f(shader.uAlpha, it.alpha);
        GLES20.glUniform1f(shader.uUnlit, it.unlit ? 1f : 0f);
        mesh.draw(shader);
    }

    private Mesh getMesh(String name) {
        Mesh m = meshes.get(name);
        if (m != null) return m;
        String path = name.equals("terrain") ? "world/terrain.wwm" : "models/" + name + ".wwm";
        try {
            byte[] data = Assets.readAll(ctx.getAssets().open(path));
            m = Mesh.load(data);
        } catch (IOException e) {
            m = null;
        }
        if (m != null) meshes.put(name, m);
        return m;
    }
}
