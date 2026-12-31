package com.ww1.game;

import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;

/** Height samples exported from Blender (format WWH1). Bilinear lookups in game space. */
final class Heightmap {
    final int cells;
    final int n;
    final float size;
    final float cell;
    private final float[] h;

    private Heightmap(int cells, float size, float[] h) {
        this.cells = cells;
        this.n = cells + 1;
        this.size = size;
        this.cell = size / cells;
        this.h = h;
    }

    static Heightmap load(InputStream in) throws IOException {
        byte[] all = Assets.readAll(in);
        ByteBuffer bb = ByteBuffer.wrap(all).order(ByteOrder.LITTLE_ENDIAN);
        byte[] magic = new byte[4];
        bb.get(magic);
        if (magic[0] != 'W' || magic[1] != 'W' || magic[2] != 'H' || magic[3] != '1') {
            throw new IOException("bad heightmap magic");
        }
        int cells = bb.getInt();
        float size = bb.getFloat();
        int count = (cells + 1) * (cells + 1);
        float[] h = new float[count];
        for (int i = 0; i < count; i++) {
            h[i] = bb.getFloat();
        }
        return new Heightmap(cells, size, h);
    }

    float height(float x, float z) {
        float fx = (x + size * 0.5f) / cell;
        float fz = (z + size * 0.5f) / cell;
        fx = MathUtil.clamp(fx, 0f, cells - 0.001f);
        fz = MathUtil.clamp(fz, 0f, cells - 0.001f);
        int i = (int) fx;
        int j = (int) fz;
        float tx = fx - i;
        float tz = fz - j;
        float h00 = h[j * n + i];
        float h10 = h[j * n + i + 1];
        float h01 = h[(j + 1) * n + i];
        float h11 = h[(j + 1) * n + i + 1];
        float a = h00 + (h10 - h00) * tx;
        float b = h01 + (h11 - h01) * tx;
        return a + (b - a) * tz;
    }

    /** Surface pitch (radians, nose up positive) along heading (fx, fz). */
    float slopeAlong(float x, float z, float fx, float fz, float half) {
        float hf = height(x + fx * half, z + fz * half);
        float hb = height(x - fx * half, z - fz * half);
        return (float) Math.atan2(hf - hb, 2f * half);
    }
}
