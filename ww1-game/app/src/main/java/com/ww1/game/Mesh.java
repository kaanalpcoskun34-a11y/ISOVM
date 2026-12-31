package com.ww1.game;

import android.opengl.GLES20;

import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.FloatBuffer;
import java.nio.ShortBuffer;

/** GPU mesh loaded from a .wwm file (format described in ww1_lib.py). Must be used on the GL thread. */
final class Mesh {
    static final int STRIDE = 9 * 4;

    private final int[] vbos;
    private final int[] ibos;
    private final int[] counts;
    final float[] bmin = new float[3];
    final float[] bmax = new float[3];

    private Mesh(int chunks) {
        vbos = new int[chunks];
        ibos = new int[chunks];
        counts = new int[chunks];
    }

    static Mesh load(byte[] data) throws IOException {
        ByteBuffer bb = ByteBuffer.wrap(data).order(ByteOrder.LITTLE_ENDIAN);
        byte[] magic = new byte[4];
        bb.get(magic);
        if (magic[0] != 'W' || magic[1] != 'W' || magic[2] != 'M' || magic[3] != '1') {
            throw new IOException("bad mesh magic");
        }
        int chunkCount = bb.getInt();
        Mesh mesh = new Mesh(chunkCount);
        for (int a = 0; a < 3; a++) mesh.bmin[a] = bb.getFloat();
        for (int a = 0; a < 3; a++) mesh.bmax[a] = bb.getFloat();
        GLES20.glGenBuffers(chunkCount, mesh.vbos, 0);
        GLES20.glGenBuffers(chunkCount, mesh.ibos, 0);
        for (int c = 0; c < chunkCount; c++) {
            int vcount = bb.getInt();
            int icount = bb.getInt();
            float[] verts = new float[vcount * 9];
            for (int k = 0; k < verts.length; k++) verts[k] = bb.getFloat();
            short[] idx = new short[icount];
            for (int k = 0; k < icount; k++) idx[k] = bb.getShort();

            FloatBuffer fb = ByteBuffer.allocateDirect(verts.length * 4).order(ByteOrder.nativeOrder()).asFloatBuffer();
            fb.put(verts).position(0);
            GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER, mesh.vbos[c]);
            GLES20.glBufferData(GLES20.GL_ARRAY_BUFFER, verts.length * 4, fb, GLES20.GL_STATIC_DRAW);

            ShortBuffer sb = ByteBuffer.allocateDirect(idx.length * 2).order(ByteOrder.nativeOrder()).asShortBuffer();
            sb.put(idx).position(0);
            GLES20.glBindBuffer(GLES20.GL_ELEMENT_ARRAY_BUFFER, mesh.ibos[c]);
            GLES20.glBufferData(GLES20.GL_ELEMENT_ARRAY_BUFFER, idx.length * 2, sb, GLES20.GL_STATIC_DRAW);
            mesh.counts[c] = icount;
        }
        GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER, 0);
        GLES20.glBindBuffer(GLES20.GL_ELEMENT_ARRAY_BUFFER, 0);
        return mesh;
    }

    void draw(Shader s) {
        for (int c = 0; c < vbos.length; c++) {
            GLES20.glBindBuffer(GLES20.GL_ARRAY_BUFFER, vbos[c]);
            GLES20.glVertexAttribPointer(s.aPos, 3, GLES20.GL_FLOAT, false, STRIDE, 0);
            GLES20.glVertexAttribPointer(s.aNormal, 3, GLES20.GL_FLOAT, false, STRIDE, 12);
            GLES20.glVertexAttribPointer(s.aColor, 3, GLES20.GL_FLOAT, false, STRIDE, 24);
            GLES20.glBindBuffer(GLES20.GL_ELEMENT_ARRAY_BUFFER, ibos[c]);
            GLES20.glDrawElements(GLES20.GL_TRIANGLES, counts[c], GLES20.GL_UNSIGNED_SHORT, 0);
        }
    }
}
