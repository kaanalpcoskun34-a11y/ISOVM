package com.ww1.game;

final class MathUtil {
    private MathUtil() {}

    static float clamp(float v, float lo, float hi) {
        return v < lo ? lo : (v > hi ? hi : v);
    }

    static float lerp(float a, float b, float t) {
        return a + (b - a) * t;
    }

    static float wrapDeg(float a) {
        a %= 360f;
        return a < 0f ? a + 360f : a;
    }

    /** Smallest signed difference target - current, in degrees (-180..180]. */
    static float angleDiff(float target, float current) {
        float d = wrapDeg(target - current);
        return d > 180f ? d - 360f : d;
    }

    static float dist2d(float ax, float az, float bx, float bz) {
        float dx = ax - bx;
        float dz = az - bz;
        return (float) Math.sqrt(dx * dx + dz * dz);
    }

    static float dist3(float ax, float ay, float az, float bx, float by, float bz) {
        float dx = ax - bx;
        float dy = ay - by;
        float dz = az - bz;
        return (float) Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    /** Distance from point p to segment a-b (3D). */
    static float segPointDist(float ax, float ay, float az, float bx, float by, float bz,
                              float px, float py, float pz) {
        float dx = bx - ax, dy = by - ay, dz = bz - az;
        float l2 = dx * dx + dy * dy + dz * dz;
        float t = l2 < 1e-6f ? 0f : clamp(((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l2, 0f, 1f);
        return dist3(ax + dx * t, ay + dy * t, az + dz * t, px, py, pz);
    }

    static float radians(float deg) {
        return (float) Math.toRadians(deg);
    }

    static float degrees(float rad) {
        return (float) Math.toDegrees(rad);
    }
}
