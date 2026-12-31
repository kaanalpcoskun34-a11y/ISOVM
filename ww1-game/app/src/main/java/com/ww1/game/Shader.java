package com.ww1.game;

import android.opengl.GLES20;

/** Single lit + fogged shader for every mesh. OpenGL ES 2.0 (GLSL ES 1.00). */
final class Shader {
    private static final String VS =
            "uniform mat4 uMVP;\n" +
            "uniform mat4 uModel;\n" +
            "uniform vec3 uTint;\n" +
            "attribute vec3 aPos;\n" +
            "attribute vec3 aNormal;\n" +
            "attribute vec3 aColor;\n" +
            "varying vec3 vNormal;\n" +
            "varying vec3 vColor;\n" +
            "varying vec3 vWorld;\n" +
            "void main() {\n" +
            "  vec4 w = uModel * vec4(aPos, 1.0);\n" +
            "  vWorld = w.xyz;\n" +
            "  vNormal = mat3(uModel) * aNormal;\n" +
            "  vColor = aColor * uTint;\n" +
            "  gl_Position = uMVP * vec4(aPos, 1.0);\n" +
            "}\n";

    private static final String FS =
            "precision mediump float;\n" +
            "varying vec3 vNormal;\n" +
            "varying vec3 vColor;\n" +
            "varying vec3 vWorld;\n" +
            "uniform vec3 uEye;\n" +
            "uniform vec3 uSun;\n" +
            "uniform vec3 uFogColor;\n" +
            "uniform float uFogStart;\n" +
            "uniform float uFogEnd;\n" +
            "uniform float uAlpha;\n" +
            "uniform float uUnlit;\n" +
            "void main() {\n" +
            "  vec3 n = normalize(vNormal);\n" +
            "  vec3 v = normalize(uEye - vWorld);\n" +
            "  if (dot(n, v) < 0.0) n = -n;\n" +
            "  float diff = max(dot(n, uSun), 0.0);\n" +
            "  float hemi = 0.5 + 0.5 * n.y;\n" +
            "  vec3 ambient = mix(vec3(0.36, 0.34, 0.31), vec3(0.58, 0.62, 0.68), hemi);\n" +
            "  vec3 light = ambient + vec3(1.0, 0.94, 0.82) * diff * 0.85;\n" +
            "  vec3 col = mix(vColor * light, vColor, uUnlit);\n" +
            "  float d = distance(uEye, vWorld);\n" +
            "  float f = clamp((d - uFogStart) / (uFogEnd - uFogStart), 0.0, 1.0);\n" +
            "  col = mix(col, uFogColor, f);\n" +
            "  gl_FragColor = vec4(col, uAlpha);\n" +
            "}\n";

    final int program;
    final int aPos, aNormal, aColor;
    final int uMVP, uModel, uTint, uEye, uSun, uFogColor, uFogStart, uFogEnd, uAlpha, uUnlit;

    Shader() {
        int vs = compile(GLES20.GL_VERTEX_SHADER, VS);
        int fs = compile(GLES20.GL_FRAGMENT_SHADER, FS);
        program = GLES20.glCreateProgram();
        GLES20.glAttachShader(program, vs);
        GLES20.glAttachShader(program, fs);
        GLES20.glLinkProgram(program);
        int[] ok = new int[1];
        GLES20.glGetProgramiv(program, GLES20.GL_LINK_STATUS, ok, 0);
        if (ok[0] == 0) {
            throw new RuntimeException("shader link failed: " + GLES20.glGetProgramInfoLog(program));
        }
        GLES20.glUseProgram(program);
        aPos = GLES20.glGetAttribLocation(program, "aPos");
        aNormal = GLES20.glGetAttribLocation(program, "aNormal");
        aColor = GLES20.glGetAttribLocation(program, "aColor");
        GLES20.glEnableVertexAttribArray(aPos);
        GLES20.glEnableVertexAttribArray(aNormal);
        GLES20.glEnableVertexAttribArray(aColor);
        uMVP = GLES20.glGetUniformLocation(program, "uMVP");
        uModel = GLES20.glGetUniformLocation(program, "uModel");
        uTint = GLES20.glGetUniformLocation(program, "uTint");
        uEye = GLES20.glGetUniformLocation(program, "uEye");
        uSun = GLES20.glGetUniformLocation(program, "uSun");
        uFogColor = GLES20.glGetUniformLocation(program, "uFogColor");
        uFogStart = GLES20.glGetUniformLocation(program, "uFogStart");
        uFogEnd = GLES20.glGetUniformLocation(program, "uFogEnd");
        uAlpha = GLES20.glGetUniformLocation(program, "uAlpha");
        uUnlit = GLES20.glGetUniformLocation(program, "uUnlit");
    }

    private static int compile(int type, String src) {
        int sh = GLES20.glCreateShader(type);
        GLES20.glShaderSource(sh, src);
        GLES20.glCompileShader(sh);
        int[] ok = new int[1];
        GLES20.glGetShaderiv(sh, GLES20.GL_COMPILE_STATUS, ok, 0);
        if (ok[0] == 0) {
            throw new RuntimeException("shader compile failed: " + GLES20.glGetShaderInfoLog(sh));
        }
        return sh;
    }
}
