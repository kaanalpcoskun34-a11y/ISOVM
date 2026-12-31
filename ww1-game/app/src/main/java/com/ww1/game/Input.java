package com.ww1.game;

/** Touch controls written by the UI thread and read by the game loop. */
final class Input {
    private Input() {}

    /** Left stick: x = steer/roll (-1..1), y = throttle/pitch, up is positive. */
    static volatile float moveX = 0f;
    static volatile float moveY = 0f;
    static volatile boolean fire = false;
    /** Throttle 0..1 (plane mode). */
    static volatile float throttle = 0.6f;
    /** One-shot requests from the UI. */
    static volatile boolean modeRequest = false;
    static volatile boolean restartRequest = false;
}
