package com.ww1.game;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;

final class Assets {
    private Assets() {}

    static byte[] readAll(InputStream in) throws IOException {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream(1 << 16);
            byte[] buf = new byte[1 << 16];
            int r;
            while ((r = in.read(buf)) != -1) {
                out.write(buf, 0, r);
            }
            return out.toByteArray();
        } finally {
            in.close();
        }
    }
}
