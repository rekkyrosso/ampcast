// https://www.shadertoy.com/view/fXy3DV
// Gold Speaker - Shadertoy version
// A gold loudspeaker seen at an angle in the lower left corner, in front of a golden waveform.
// The membrane (cone + dust cap) moves in and out with the bass, ripples with the mids,
// and the gold glints with the treble.
// iChannel0: Music / SoundCloud / Microphone (row 0 = FFT, row 1 = waveform)

// ---------------- Settings ----------------
#define SPK_X        0.36    // speaker centre x (fraction of the shorter screen side, from the left)
#define SPK_Y        0.40    // speaker centre y (fraction of the shorter screen side, from the bottom)
#define SPK_SIZE     0.50    // speaker radius (fraction of the shorter screen side)
#define YAW          0.80    // turn away from the viewer (radians, 0 = facing the viewer)
#define ROLL         0.22    // tilt of the speaker (radians)
#define THICK        0.16    // depth of the basket rim (fraction of the radius)
#define EXCURSION    0.09    // how far the membrane moves with the bass (fraction of the radius)
#define RIPPLE       0.0025  // ripples on the cone with the mids (0 = off)
#define CELL         0.032   // honeycomb cell size on the cone (fraction of the radius)
#define GLINT        0.8     // gold glints with the treble (0 = off)
#define GOLD         vec3(1.00, 0.72, 0.30)
#define NAVY         vec3(0.05, 0.08, 0.17)

#define WAVE_Y       0.5     // height of the wave line (fraction of screen height)
#define WAVE_AMP     0.30    // max wave height above/below the line (fraction of screen height)
#define WAVE_GAIN    2.5     // wave gain (soft-limited, so loud parts never exceed WAVE_AMP)
#define WAVE_PX      1.6     // wave core half-thickness in pixels
#define WAVE_GLOW    14.0    // wave glow radius in pixels
#define WAVE_BRIGHT  1.0     // wave brightness

#define BG_COLOR     vec3(0.0)   // background colour

#define PI 3.14159265
#define SHADOW_LEN   1.0     // length of the shadows on the cone

float fftAt(float x)  { return texture(iChannel0, vec2(clamp(x, 0.001, 0.999), 0.25)).r; }
// Wave height (pixels from the wave line) at screen x; soft-limited gain
float waveY(float x, float ampPx) {
    float s = (texture(iChannel0, vec2(clamp(x, 0.001, 0.999), 0.75)).r - 0.5) * 2.0 * WAVE_GAIN;
    return s / (1.0 + abs(s)) * ampPx;
}

// ---------------- Speaker profile ----------------
// x = height of the front surface (toward the viewer) at radius r (1 = outer rim),
// y = its slope dh/dr (analytic, so one evaluation gives both).
// e = membrane excursion, rip = ripple amount.
vec2 profile(float r, float e, float rip) {
    if (r > 0.93) {                                      // outer rim: rounded bead
        float s = (r - 0.965) / 0.045;
        float k = sqrt(max(1.0 - s * s, 0.01));
        return vec2(0.05 * k, clamp(-0.05 * s / (k * 0.045), -6.0, 6.0));
    }
    if (r > 0.86) {                                      // inner gold ring
        float x = (r - 0.86) / 0.07 * PI;
        return vec2(0.02 + 0.014 * sin(x), 0.014 * cos(x) * PI / 0.07);
    }
    float edge = -0.04 + e;                              // cone edge (moves with the membrane)
    if (r > 0.80) {                                      // rubber surround: half roll
        float s = (0.86 - r) / 0.06;
        return vec2(mix(0.02, edge, s) + 0.03 * sin(s * PI),
                    -((edge - 0.02) + 0.03 * PI * cos(s * PI)) / 0.06);
    }
    if (r > 0.30) {                                      // cone: recessed toward the centre
        float ph = r * 42.0 - iTime * 9.0;
        float rw = rip * smoothstep(0.80, 0.70, r);
        float sc = (0.80 - r) / 0.50;                    // 0 at the edge, 1 at the cap: concave cone
        return vec2(edge - 0.13 * sc * (2.0 - sc) + rw * sin(ph),
                    0.13 * (2.0 - 2.0 * sc) / 0.50 + rw * 42.0 * cos(ph));
    }
    float base = edge - 0.13;
    if (r > 0.26) {                                      // gold ring around the dust cap
        float x = (r - 0.26) / 0.04 * PI;
        return vec2(base + 0.022 * sin(x), 0.022 * cos(x) * PI / 0.04);
    }
    float s = r / 0.26;                                  // dust cap dome
    float k = sqrt(max(1.0 - s * s, 0.01));
    return vec2(base + 0.07 * k, clamp(-0.07 * s / (k * 0.26), -6.0, 6.0));
}

// Honeycomb: xy = offset from cell centre (cell units), z = distance to the cell edge
vec3 hexCell(vec2 p) {
    const vec2 s = vec2(1.0, 1.7320508);
    vec4 hc = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
    vec4 h  = vec4(p - hc.xy * s, p - (hc.zw + 0.5) * s);
    vec2 g  = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? h.xy : h.zw;
    vec2 a  = abs(g);
    return vec3(g, 0.5 - max(dot(a, s * 0.5), a.x));
}

// Studio environment for the gold reflections (pow replaced by multiplications)
float env(vec3 rf, vec3 L, float glint) {
    float sky = clamp(0.5 + 0.5 * rf.y, 0.0, 1.0);
    sky = sky * sky * sky;
    float b = max(dot(rf, L), 0.0);
    float b2 = b * b, b4 = b2 * b2, b8 = b4 * b4, b16 = b8 * b8;
    float box = b16 * b8 * b4 * b2 * (1.6 + glint);      // b^30
    float sd = max(dot(rf, vec3(0.906, -0.101, 0.403)), 0.0);
    float sd2 = sd * sd;
    return 0.04 + 0.85 * sky + box + sd2 * sd2 * sd2 * 0.35;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2  res = iResolution.xy;
    vec2  pix = fragCoord;
    vec2  uv  = pix / res;

    vec3 acc = BG_COLOR;

    // ================= GOLDEN WAVE (behind the speaker) =================
    float yW   = WAVE_Y * res.y;
    float ampW = WAVE_AMP * res.y;
    if (abs(pix.y - yW) < ampW + 5.0 * WAVE_GLOW) {
        float wy    = yW + waveY(uv.x, ampW);
        float wy2   = yW + waveY(uv.x + 1.5 / res.x, ampW);
        float slope = (wy2 - wy) / 1.5;                           // pixels per pixel
        float dv    = abs(pix.y - wy);
        float dist  = dv / sqrt(1.0 + min(slope * slope, 16.0));  // even core thickness
        // Halo: distance to the wave here and 0.8 glow radii left/right (no streaks on steep flanks)
        float ox = 0.8 * WAVE_GLOW;
        float yl = yW + waveY(uv.x - ox / res.x, ampW);
        float yr = yW + waveY(uv.x + ox / res.x, ampW);
        float dmin = min(dv, min(length(vec2(ox, pix.y - yl)), length(vec2(ox, pix.y - yr))));
        float halo = exp(-dmin / WAVE_GLOW) * 0.5;
        float dc   = dist / WAVE_PX;
        float core = exp(-dc * dc);
        acc += (mix(GOLD, vec3(1.0, 0.95, 0.8), 0.6) * core + GOLD * halo) * WAVE_BRIGHT;
    }

    // ================= SPEAKER =================
    float S   = min(res.x, res.y);
    float Rpx = SPK_SIZE * S;                            // radius in pixels
    vec2  d   = (pix - vec2(SPK_X, SPK_Y) * S) / Rpx;    // screen offset in radius units

    // Orientation: projections of the speaker axes (u, v in the front plane, n = forward)
    float cy = cos(YAW), sy = sin(YAW), cr = cos(ROLL), sr = sin(ROLL);
    vec2 U  = vec2(cr * cy, sr * cy);
    vec2 V  = vec2(-sr, cr);
    vec2 N2 = vec2(cr * sy, sr * sy);

    // Screen -> front-plane coordinates (inverse of mat2(U, V))
    float det = U.x * V.y - V.x * U.y;
    vec2 q0 = vec2(V.y * d.x - V.x * d.y, -U.y * d.x + U.x * d.y) / det;
    vec2 Dq = vec2(V.y * N2.x - V.x * N2.y, -U.y * N2.x + U.x * N2.y) / det;  // plane shift per unit depth

    float aa = 1.5 / Rpx;                                // ~1.5 pixels in radius units

    // Silhouette: front disc swept back by THICK (a capsule in plane coordinates)
    vec2  seg  = -THICK * Dq;
    float hS   = clamp(dot(q0, seg) / dot(seg, seg), 0.0, 1.0);
    float dCap = length(q0 - seg * hS) - 1.0;

    if (dCap < aa / cy) {
        float cover = 1.0 - smoothstep(0.0, aa / cy, dCap);
        vec3 u3 = vec3(U, -sy), v3 = vec3(V, 0.0), n3 = vec3(N2, cy);

        // Audio
        float bass   = (fftAt(0.02) + fftAt(0.05) + fftAt(0.08)) / 3.0;
        float treble = (fftAt(0.45) + fftAt(0.60) + fftAt(0.75)) / 3.0;
        float e      = EXCURSION * clamp(bass * 1.3 - 0.35, -0.3, 1.0);
        float glint  = GLINT * treble;

        vec3 L = vec3(-0.443, 0.739, 0.507);             // key light: upper left, front
        vec3 col;

        float r0 = length(q0);
        if (r0 > 1.0) {
            // ---------- Side of the rim (cylinder) ----------
            // Points q0 - h*Dq with |.| = 1; the visible one is the nearer to the viewer
            float A = dot(Dq, Dq), B = -2.0 * dot(q0, Dq), C = dot(q0, q0) - 1.0;
            float sq = sqrt(max(B * B - 4.0 * A * C, 0.0));
            float h1 = (-B + sq) / (2.0 * A);
            float h2 = (-B - sq) / (2.0 * A);
            vec2  p1 = q0 - h1 * Dq, p2 = q0 - h2 * Dq;
            vec3  zc = vec3(u3.z, v3.z, n3.z);
            bool  first = dot(vec3(p1, h1), zc) > dot(vec3(p2, h2), zc);
            float h = clamp(first ? h1 : h2, -THICK, 0.0);
            vec2  p = first ? p1 : p2;

            float t = -h / THICK;                        // 0 = front edge, 1 = back
            float groove = 0.5 + 0.5 * cos(t * PI * 6.0);
            float ang = atan(p.y, p.x);
            float tab = smoothstep(0.04, 0.0, abs(fract(ang / (2.0 * PI) * 8.0) - 0.5) - 0.06) * step(0.55, t);
            vec3 nL = normalize(vec3(p, (groove - 0.5) * 0.35 + tab * 0.3));
            vec3 N  = nL.x * u3 + nL.y * v3 + nL.z * n3;
            vec3 rf = reflect(vec3(0.0, 0.0, -1.0), N);
            col = GOLD * env(rf, L, glint) * mix(1.0, 0.45, t) * (0.8 + 0.2 * groove);
        } else {
            // ---------- Front ----------
            float mid = (fftAt(0.18) + fftAt(0.25) + fftAt(0.32)) / 3.0;
            float rip = RIPPLE * mid;

            // Parallax: recessed parts appear shifted -> find the surface point seen here
            float hEst = (r0 > 0.86) ? 0.03 : max(-0.04 + e - 0.13 * clamp((0.80 - r0) / 0.5, 0.0, 1.0) * (2.0 - clamp((0.80 - r0) / 0.5, 0.0, 1.0)), -0.135 + e);
            vec2 q  = q0 - hEst * Dq;
            for (int i = 0; i < 3; i++) q = mix(q, q0 - profile(length(q), e, rip).x * Dq, 0.6);
            float r = length(q);
            vec2 hp = profile(r, e, rip);
            q = q0 - hp.x * Dq;
            r = length(q);
            vec2 rd   = q / max(r, 1e-4);
            vec2 grad = rd * hp.y;

            // Material zones
            float isNavy = 0.0, gap = 0.0, ao = 1.0;
            if (r < 0.26) {                                              // dust cap with rings
                isNavy = 1.0;
                grad += rd * 0.08 * sin(r * 110.0);
            } else if (r > 0.30 && r < 0.80) {                           // honeycomb cone
                ao = mix(0.55, 1.0, smoothstep(0.30, 0.45, r)) * mix(0.6, 1.0, smoothstep(0.80, 0.72, r));
                float fadeM = smoothstep(3.0, 8.0, CELL * Rpx * cy);     // fade when too small
                if (fadeM > 0.0) {
                    vec3 hx = hexCell(q / CELL);
                    grad += hx.xy * 3.0 * fadeM;                         // domed facets
                    gap   = (1.0 - smoothstep(0.03, 0.09, hx.z)) * fadeM; // dark seams
                }
            } else if (r >= 0.80 && r < 0.86) {
                isNavy = 1.0;                                            // rubber surround
            } else if (r > 0.86 && r < 0.93) {
                grad += rd * 0.25 * sin(r * 260.0);                      // fine grooves
            }

            vec3 nL = normalize(vec3(-grad, 1.0));
            vec3 N  = nL.x * u3 + nL.y * v3 + nL.z * n3;
            vec3 rf = reflect(vec3(0.0, 0.0, -1.0), N);

            if (isNavy > 0.0) {
                float diff = max(dot(N, L), 0.0);
                float b  = max(dot(rf, L), 0.0);
                float b2 = b * b, b4 = b2 * b2, b8 = b4 * b4;
                float spec = b8 * b8 * b8 * b8 * b8;                     // b^40
                col = NAVY * (0.35 + 0.9 * diff)
                    + vec3(0.45, 0.55, 0.8) * (spec * (0.6 + bass) + b4 * b2 * 0.12);
            } else {
                col = GOLD * env(rf, L, glint);
                col = mix(col, NAVY * 0.5, gap * 0.85);
            }
            col *= ao;
            // Shadows on the recessed membrane: rim and dust cap block the light (depth cue)
            if (r < 0.80) {
                vec3 Ll = vec3(dot(L, u3), dot(L, v3), dot(L, n3));
                vec2 sd = Ll.xy / max(Ll.z, 0.45) * SHADOW_LEN;
                float rimSh = smoothstep(0.80, 0.86, length(q + sd * (0.03 - hp.x)));
                float capTop = -0.04 + e - 0.13 + 0.07;
                float capSh = (r > 0.30 && hp.x < capTop)
                            ? 1.0 - smoothstep(0.22, 0.28, length(q + sd * (capTop - hp.x))) : 0.0;
                col *= (1.0 - 0.65 * rimSh) * (1.0 - 0.45 * capSh);
                col *= mix(0.55, 1.0, smoothstep(0.30, 0.80, r) * 0.6 + step(r, 0.30) * 0.4);  // darker deep inside
            }
            // soft shadow of the rim on the membrane
            col *= mix(0.6, 1.0, smoothstep(0.78, 0.70, r) + step(0.86, r));
        }

        col = clamp(col, 0.0, 1.0);
        acc = mix(acc, col, cover);
    }

    fragColor = vec4(clamp(acc, 0.0, 1.0), 1.0);
}
