package com.ww1.game;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.MotionEvent;
import android.view.View;

/** Touch controls and HUD drawn on top of the GL surface. */
final class HudView extends View {
    private volatile Game.Snapshot snap;
    private volatile String error;

    private final Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint stroke = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF rect = new RectF();
    private final float dp;

    private float jx, jy, jr;
    private float fx, fy, fr;
    private float bx1, by1, bx2, by2;
    private float sx1, sy1, sx2, sy2;

    HudView(Context ctx) {
        super(ctx);
        dp = ctx.getResources().getDisplayMetrics().density;
        stroke.setStyle(Paint.Style.STROKE);
        stroke.setStrokeWidth(3f * dp);
        text.setColor(Color.WHITE);
        text.setShadowLayer(4f * dp, 0f, 0f, Color.BLACK);
        setBackgroundColor(Color.TRANSPARENT);
    }

    void post(Game.Snapshot s, String err) {
        snap = s;
        error = err;
        postInvalidate();
    }

    @Override
    protected void onSizeChanged(int w, int h, int ow, int oh) {
        super.onSizeChanged(w, h, ow, oh);
        jr = 80f * dp;
        jx = 30f * dp + jr * 1.1f;
        jy = h - 30f * dp - jr * 1.1f;
        fr = 58f * dp;
        fx = w - 120f * dp;
        fy = h - 120f * dp;
        bx1 = w - 250f * dp;
        by1 = 16f * dp;
        bx2 = w - 16f * dp;
        by2 = 70f * dp;
        sx1 = w - 84f * dp;
        sx2 = w - 40f * dp;
        sy1 = h * 0.22f;
        sy2 = h * 0.78f;
    }

    @Override
    protected void onDraw(Canvas c) {
        Game.Snapshot s = snap;
        if (error != null) {
            text.setTextSize(18f * dp);
            c.drawText(error, 20f * dp, 40f * dp, text);
            return;
        }
        if (s == null) return;
        boolean plane = s.plane;

        // Left stick
        stroke.setColor(Color.argb(120, 255, 255, 255));
        c.drawCircle(jx, jy, jr, stroke);
        fill.setColor(Color.argb(150, 255, 255, 255));
        c.drawCircle(jx + Input.moveX * jr * 0.6f, jy - Input.moveY * jr * 0.6f, jr * 0.36f, fill);
        text.setTextSize(13f * dp);
        c.drawText(plane ? "YÖN / YÜKSELİŞ" : "SÜRÜŞ", jx - 40f * dp, jy + jr + 22f * dp, text);

        // Fire button
        fill.setColor(Input.fire ? Color.argb(230, 200, 60, 40) : Color.argb(120, 200, 60, 40));
        c.drawCircle(fx, fy, fr, fill);
        stroke.setColor(Color.argb(180, 255, 255, 255));
        c.drawCircle(fx, fy, fr, stroke);
        text.setTextSize(18f * dp);
        c.drawText(plane ? "MİTRALYÖZ" : "TOP ATEŞİ", fx - 56f * dp, fy + 6f * dp, text);

        // Board / land button
        rect.set(bx1, by1, bx2, by2);
        fill.setColor(s.canBoard || s.plane ? Color.argb(170, 40, 110, 60) : Color.argb(110, 60, 60, 60));
        c.drawRoundRect(rect, 12f * dp, 12f * dp, fill);
        text.setTextSize(17f * dp);
        c.drawText(s.boardText, bx1 + 22f * dp, by1 + 34f * dp, text);

        // Throttle slider (plane only)
        if (plane) {
            rect.set(sx1, sy1, sx2, sy2);
            stroke.setColor(Color.argb(160, 255, 255, 255));
            c.drawRoundRect(rect, 10f * dp, 10f * dp, stroke);
            float ky = sy2 - (sy2 - sy1) * Input.throttle;
            fill.setColor(Color.argb(210, 255, 210, 90));
            c.drawRoundRect(new RectF(sx1 - 4f * dp, ky - 8f * dp, sx2 + 4f * dp, ky + 8f * dp), 6f * dp, 6f * dp, fill);
            text.setTextSize(12f * dp);
            c.drawText("GAZ", sx1 - 6f * dp, sy2 + 18f * dp, text);
        }

        // Status (top-left)
        float x = 20f * dp;
        float y = 34f * dp;
        text.setTextSize(20f * dp);
        c.drawText("Mod: " + s.mode + "   Skor: " + s.score, x, y, text);
        y += 26f * dp;
        drawBar(c, x, y, "Tank", s.tankHp, s.tankMax);
        y += 22f * dp;
        if (plane) {
            drawBar(c, x, y, "Uçak", s.planeHp, s.planeMax);
            y += 22f * dp;
            text.setTextSize(15f * dp);
            c.drawText(String.format(java.util.Locale.US, "Hız %.0f km/s   İrtifa %.0f m", s.speedKmh, s.altitude), x, y, text);
            y += 24f * dp;
        } else {
            text.setTextSize(15f * dp);
            c.drawText(String.format(java.util.Locale.US, "Hız %.0f km/s", s.speedKmh), x, y, text);
            y += 24f * dp;
        }
        text.setTextSize(15f * dp);
        text.setColor(Color.rgb(255, 230, 160));
        c.drawText("GÖREVLER", x, y + 6f * dp, text);
        text.setColor(Color.WHITE);
        y += 26f * dp;
        for (int i = 0; i < s.objectives.length; i++) {
            text.setColor(s.done[i] ? Color.rgb(140, 230, 140) : Color.WHITE);
            c.drawText((s.done[i] ? "✔ " : "• ") + s.objectives[i], x, y, text);
            y += 22f * dp;
        }
        text.setColor(Color.WHITE);

        // Center message
        if (s.message != null && !s.message.isEmpty()) {
            text.setTextSize(22f * dp);
            text.setColor(Color.rgb(255, 240, 180));
            float tw = text.measureText(s.message);
            c.drawText(s.message, (getWidth() - tw) * 0.5f, getHeight() * 0.22f, text);
            text.setColor(Color.WHITE);
        }

        if (!"PLAYING".equals(s.state)) {
            fill.setColor(Color.argb(170, 0, 0, 0));
            c.drawRect(0, 0, getWidth(), getHeight(), fill);
            boolean won = "WON".equals(s.state);
            text.setTextSize(34f * dp);
            text.setColor(won ? Color.rgb(160, 240, 160) : Color.rgb(255, 150, 130));
            String title = won ? "ZAFER: SİPER ELE GEÇİRİLDİ!" : "GÖREV BAŞARISIZ";
            c.drawText(title, (getWidth() - text.measureText(title)) * 0.5f, getHeight() * 0.42f, text);
            text.setTextSize(20f * dp);
            text.setColor(Color.WHITE);
            String sc = "Skor: " + s.score;
            c.drawText(sc, (getWidth() - text.measureText(sc)) * 0.5f, getHeight() * 0.42f + 40f * dp, text);
            String again = "Yeniden başlamak için ekrana dokun";
            c.drawText(again, (getWidth() - text.measureText(again)) * 0.5f, getHeight() * 0.42f + 80f * dp, text);
        }
    }

    private void drawBar(Canvas c, float x, float y, String label, float value, float max) {
        text.setTextSize(15f * dp);
        c.drawText(label, x, y + 12f * dp, text);
        float w = 220f * dp;
        float h = 12f * dp;
        float left = x + 60f * dp;
        fill.setColor(Color.argb(120, 0, 0, 0));
        c.drawRoundRect(new RectF(left, y, left + w, y + h), 4f * dp, 4f * dp, fill);
        float f = Math.max(0f, Math.min(1f, value / max));
        fill.setColor(f > 0.5f ? Color.rgb(90, 200, 90) : (f > 0.25f ? Color.rgb(230, 190, 60) : Color.rgb(220, 70, 60)));
        c.drawRoundRect(new RectF(left, y, left + w * f, y + h), 4f * dp, 4f * dp, fill);
    }

    private boolean inCircle(float x, float y, float cx, float cy, float r) {
        float dx = x - cx, dy = y - cy;
        return dx * dx + dy * dy <= r * r;
    }

    @Override
    public boolean onTouchEvent(MotionEvent e) {
        int action = e.getActionMasked();
        int skip = (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_POINTER_UP || action == MotionEvent.ACTION_CANCEL)
                ? e.getActionIndex() : -1;
        if (action == MotionEvent.ACTION_CANCEL) skip = -2;

        if (action == MotionEvent.ACTION_DOWN || action == MotionEvent.ACTION_POINTER_DOWN) {
            int ai = e.getActionIndex();
            float x = e.getX(ai), y = e.getY(ai);
            if (x >= bx1 && x <= bx2 && y >= by1 && y <= by2) {
                Input.modeRequest = true;
            }
            Game.Snapshot s = snap;
            if (s != null && !"PLAYING".equals(s.state)) {
                Input.restartRequest = true;
            }
        }

        boolean fire = false;
        boolean stick = false;
        float mx = 0f, my = 0f;
        boolean plane = snap != null && snap.plane;
        for (int i = 0; i < e.getPointerCount(); i++) {
            if (i == skip || skip == -2) continue;
            float x = e.getX(i), y = e.getY(i);
            if (inCircle(x, y, fx, fy, fr * 1.25f)) {
                fire = true;
            } else if (!stick && inCircle(x, y, jx, jy, jr * 1.6f)) {
                stick = true;
                mx = MathUtil.clamp((x - jx) / jr, -1f, 1f);
                my = MathUtil.clamp((jy - y) / jr, -1f, 1f);
            } else if (plane && x >= sx1 - 20f * dp && x <= sx2 + 20f * dp && y >= sy1 - 20f * dp && y <= sy2 + 20f * dp) {
                Input.throttle = MathUtil.clamp(1f - (y - sy1) / (sy2 - sy1), 0f, 1f);
            }
        }
        Input.fire = fire;
        Input.moveX = mx;
        Input.moveY = my;
        return true;
    }
}
