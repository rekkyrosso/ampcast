// https://www.shadertoy.com/view/N3yGWc
// Glass DNA viusalizer ©2026 Orblivius [ kilja ]

void mainImage(out vec4 O, in vec2 U) {
    int x = int(U.x), y = int(U.y);

    // camera, integrated from drag deltas:  r = roll, g = pitch, ba = last mouse (-1 = not dragging)
    if (y == 0 && x == SD_CAM_X) {
        vec4  st    = texelFetch(iChannel0, ivec2(SD_CAM_X, 0), 0);
        float roll  = st.r, pitch = st.g;
        vec2  last  = st.ba;
        if (iFrame < 3 || roll != roll || pitch != pitch) { O = vec4(0.0, 0.0, -1.0, -1.0); return; }
        if (iMouse.z > 0.0) {
            vec2 m = iMouse.xy / iResolution.xy;
            if (last.x >= 0.0) {
                vec2 dm = m - last;
                roll  += dm.x * SD_DRAG_YAW;
                pitch -= dm.y * SD_DRAG_PITCH;
            }
            last = m;
        } else {
            last = vec2(-1.0);
        }
        O = vec4(roll, pitch, last);
        return;
    }

    // backdrop hue: one step per bar, only while kicks are landing
    // both values are WRAPPED — this buffer is half-float and cannot hold a growing counter
    if (y == 0 && x == SD_HUE_X) {
        vec4  st      = texelFetch(iChannel0, ivec2(SD_HUE_X, 0), 0);
        float acc     = st.r, lastBar = st.g;
        float bar     = mod(floor(iBeatNum / DNA_BG_BEATS), 1024.0);
        if (iFrame < 3 || acc != acc || lastBar != lastBar) { O = vec4(0.0, bar, 0.0, 1.0); return; }
        if (gKicksPresent > 0.5 && bar != lastBar) acc = mod(acc + DNA_BG_JUMP, 6.28318530718);
        O = vec4(acc, bar, 0.0, 1.0);
        return;
    }

    // four band levels: RMS over bins 0-1 / 2-8 / 9-30 / 31-96
    if (y == 1 && x == 2) {
        vec4 sq = vec4(0.0);
        for (int i =  0; i <=  1; i++) { float v = texelFetch(iChannel0, ivec2(i, 0), 0).r; sq.x += v * v; }
        for (int i =  2; i <=  8; i++) { float v = texelFetch(iChannel0, ivec2(i, 0), 0).r; sq.y += v * v; }
        for (int i =  9; i <= 30; i++) { float v = texelFetch(iChannel0, ivec2(i, 0), 0).r; sq.z += v * v; }
        for (int i = 31; i <= 96; i++) { float v = texelFetch(iChannel0, ivec2(i, 0), 0).r; sq.w += v * v; }
        O = sqrt(sq / vec4(2.0, 7.0, 22.0, 66.0));
        return;
    }

    if (y != 0 || x >= FFT_N) { O = vec4(0.0); return; }

    // per-bin envelope off the FFT row: fast attack, level-dependent release, frame-rate normalised
    float target = abs(texelFetch(iChannel1, ivec2(x, 0), 0).r) * DNA_AUD_GAIN;
    float prev   = texelFetch(iChannel0, ivec2(x, 0), 0).r;
    float k = (target > prev)
            ? DNA_ATTACK
            : DNA_RELEASE * max(pow(clamp(prev, 0.0, 1.0), DNA_REL_CURVE - 1.0), DNA_REL_FLOOR);
    float dt = (iTimeDelta > 0.0 && iTimeDelta < 0.25) ? iTimeDelta : (1.0 / 60.0);
    k = 1.0 - pow(1.0 - k, dt * 60.0);
    O = vec4(prev + (target - prev) * k, 0.0, 0.0, 1.0);
}
