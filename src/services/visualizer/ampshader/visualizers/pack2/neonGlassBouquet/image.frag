// https://www.shadertoy.com/view/NcjcWd
// =====================================================================
// NEON GLASS BOUQUET - Image tab (v2)
// iChannel0 = Buffer A, iChannel1 = Cubemap A (filter: mipmap)
// A glass cube tumbles in a studio whose back wall is dripping neon paint. Inside, a ball of neon
// line-art flowers cycles through the colour wheel, each flower pulsing to its own slice of the
// spectrum. The glass reflects the studio lights off bevelled rims, bends the dripping wall
// through itself with rainbow fringes, tints green with thickness, and wears paint drips of its own.
// On the floor: a spectrum ring, caustics, a wet mirror of the wall and low mist pushed by the bass.
// =====================================================================

struct Ctx { float T, hueK, bass, mid, high, beat, rotX, px, tk, hat; };

Ctx getCtx() {
    Ctx C;
#if AUDIO_REACTIVE
    vec4 A0 = texelFetch(iChannel0, ivec2(0, 0), 0);
    vec4 A1 = texelFetch(iChannel0, ivec2(1, 0), 0);
    vec4 A3 = texelFetch(iChannel0, ivec2(3, 0), 0);
    C.bass = A0.x; C.mid = A0.y; C.high = A0.z; C.beat = A0.w;
    C.T = A1.x; C.hueK = A1.y; C.rotX = A1.z;
    C.hat = A3.x; C.tk = A3.z;
#else
    C.bass = 0.0; C.mid = 0.0; C.high = 0.0; C.beat = 0.0;
    C.T = iTime; C.hueK = 0.0; C.rotX = 0.0; C.hat = 0.0; C.tk = 10.0;
#endif
    C.px = 0.0;
    return C;
}

// Box-projected cubemap. Cube A is rendered from the cube's centre, so a plain direction lookup puts
// the room in the wrong place. Instead: find where the ray from the glass point really hits the
// studio walls and look THAT point up. The room seen through the glass then lines up with the room
// around it, which is what makes glass read as clear instead of ghostly.
vec3 envP(vec3 p, vec3 d, float lod) {
    vec3 hi = step(0.0, d);
    vec3 t = (mix(vec3(-10.0, FLOOR_Y, WALL_Z), vec3(10.0, 6.0, 9.0), hi) - p) * (2.0 * hi - 1.0) / max(abs(d), 1e-5);
    return textureLod(iChannel1, p + d * min(min(t.x, t.y), t.z), lod).rgb;
}

vec3 modeWeights(float t) {
#if PARALLAX_MODE == 1
    return vec3(1.0, 0.0, 0.0);
#elif PARALLAX_MODE == 2
    return vec3(0.0, 1.0, 0.0);
#elif PARALLAX_MODE == 3
    return vec3(0.0, 0.0, 1.0);
#else
    float hold = 16.0, fade = 4.0;
    float k = mod(floor(t / hold), 3.0);
    float f = smoothstep(hold - fade, hold, mod(t, hold));
    vec3 a = vec3(equal(vec3(k), vec3(0.0, 1.0, 2.0)));
    vec3 b = vec3(equal(vec3(mod(k + 1.0, 3.0)), vec3(0.0, 1.0, 2.0)));
    return mix(a, b, f);
#endif
}

// ---------------- the bouquet (cube-local space, cube = [-1,1]^3) ----------------
#define NFL 13
#define NLEAF 8

void flowerAt(int i, float T, out vec3 c, out vec3 n, out float r, out float id) {
    // a ball of flowers facing outwards (fibonacci sphere), so it reads from every side as the cube turns
    float fi = float(i);
    id = hash11(fi * 17.0 + 5.0);
    float y = 1.0 - (fi + 0.5) / float(NFL) * 2.0;
    float a = fi * 2.39996 + 0.5;
    float rr = sqrt(max(1.0 - y * y, 0.0));
    n = vec3(cos(a) * rr, y, sin(a) * rr);
    // sizes: every 4th is a big rose, the rest cosmos and blossoms
    r = (i % 4 == 1) ? 0.42 : (id > 0.45 ? 0.31 : 0.22);
    c = n * 0.52;                                   // just outside the dark core
    c += 0.02 * vec3(sin(T * 0.7 + id * 20.0), sin(T * 0.9 + id * 31.0), cos(T * 0.6 + id * 13.0));
    n = normalize(n + 0.15 * vec3(sin(id * 40.0), 0.0, cos(id * 40.0)));
    r *= 1.0 + 0.06 * sin(T * 1.3 + id * 9.0);
}

// flower data, computed once per pixel (not once per bounce)
vec3 gC[NFL], gN[NFL], gU[NFL], gV[NFL];
float gR[NFL], gId[NFL], gHue[NFL], gS[NFL];

float neonLine(float dWorld, float w) { float k = w / (abs(dWorld) + w); return k * k; }

void basis(vec3 n, out vec3 u, out vec3 v) {
    u = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    v = cross(n, u);
}

void setupFlowers(Ctx C) {
    for (int i = 0; i < NFL; i++) {
        vec3 c, n; float r, id;
        flowerAt(i, C.T, c, n, r, id);
        float s = specAt(iChannel0, 0.04 + 0.8 * fract(id * 7.31));     // each flower listens to its own slice
        gC[i] = c; gN[i] = n; gId[i] = id; gS[i] = s;
        gR[i] = r * (1.0 + 0.1 * C.beat + 0.18 * s);
        gHue[i] = skyHue(C.T, C.hueK, c.y * 0.5 + 0.5, id);
        basis(n, gU[i], gV[i]);
    }
}

// ---- 2D glyphs in the style of the source art: filled glowing petals, bright outlines,
// fine hatching, colour sweeping across the wheel from core to edge.
// q is in units of the flower radius rk (world), w is the line half-width (world).

// big ruffled rose: concentric scalloped petal rings
vec3 roseGlyph(vec2 q, float rk, float w, float hue, Ctx C) {
    float r = length(q);
    if (r > 1.15) return vec3(0.0);
    float th = atan(q.y, q.x + 1e-5);
    vec3 col = vec3(0.0);
    float outer = 0.0;
    for (int k = 0; k < 6; k++) {
        float fk = float(k);
        float Rk = 1.0 - fk * 0.16;
        float rr = Rk * (1.0 + 0.07 * sin((5.0 + fk) * th + fk * 1.7 + C.T * 0.2) + 0.025 * sin(13.0 * th + fk * 2.9));
        if (k == 0) outer = rr;
        float ring = neonLine((r - rr) * rk, w * (1.0 + 0.7 * C.mid));
        // petal splits: short radial creases just inside each ring
        float band = smoothstep(rr - 0.14, rr - 0.03, r) * step(r, rr);
        float crease = neonLine(sin((5.0 + fk) * 0.5 * th + fk) * r * rk / (5.0 + fk), w * 0.7) * band;
        col += neon(hue + (1.0 - rr) * 0.5 + 0.05) * (ring * (1.2 - fk * 0.1) + crease * 0.6);
    }
    float inside = 1.0 - smoothstep(outer - 0.02, outer, r);
    float hatch = inside * smoothstep(0.7, 1.0, cos(th * 70.0)) * smoothstep(0.15, 0.6, r) * 0.25;
    col += neon(hue + (1.0 - r) * 0.5) * inside * (0.12 + 0.45 * (1.0 - r) * (1.0 - r)) + neon(hue + 0.2) * hatch;
    col += mix(neon(hue + 0.5), vec3(1.0, 0.9, 0.75), 0.4) * exp(-r * 10.0) * (0.6 + 1.5 * C.bass);
    return col;
}

// cosmos / daisy: many slender striped petals and a dotted centre
vec3 cosmosGlyph(vec2 q, float np, float rk, float w, float hue, Ctx C) {
    float r = length(q);
    if (r > 1.1) return vec3(0.0);
    vec2 qp = domPolar(q, np);
    float sd = sdVesica(vec2(qp.y, qp.x - 0.57), 0.875 * (8.0 / np) + 0.2, 0.765 * (8.0 / np) + 0.2 - 0.11 * (8.0 / np));
    float inside = step(sd, 0.0) * step(0.16, r);
    float edge = neonLine(sd * rk, w * (1.0 + 0.7 * C.mid));
    float stripes = inside * smoothstep(0.55, 1.0, cos(qp.y / max(r, 0.05) * 55.0)) * 0.35;   // hatching along the petal
    float vein = inside * neonLine(qp.y * rk, w * 0.6) * 0.5;
    vec3 col = neon(hue + (1.0 - r) * 0.45 + 0.05) * (edge * 1.4 + vein + stripes)
             + neon(hue + (1.0 - r) * 0.45) * inside * (0.14 + 0.6 * (1.0 - r));
    // centre: hot disk + ring of stamen dots
    vec2 sp = domPolar(q, 14.0);
    float dots = 0.012 / (length(sp - vec2(0.24, 0.0)) * rk + 0.012 * 0.5);
    col += mix(neon(hue + 0.4), vec3(1.0, 0.95, 0.7), 0.5) * (exp(-r * 12.0) * (0.7 + 1.5 * C.bass) + dots * dots * 0.08 * step(r, 0.34));
    return col;
}

// small five-petal blossom
vec3 blossomGlyph(vec2 q, float rk, float w, float hue, Ctx C) {
    float r = length(q);
    if (r > 1.1) return vec3(0.0);
    vec2 qp = domPolar(q, 5.0);
    float sd = length(qp - vec2(0.52, 0.0)) - 0.42 - 0.04 * cos(atan(qp.y, qp.x - 0.52) * 2.0);
    float inside = step(sd, 0.0);
    float edge = neonLine(sd * rk, w);
    float crease = inside * neonLine(qp.y * rk, w * 0.6) * smoothstep(0.1, 0.4, r) * 0.5;
    return neon(hue + (1.0 - r) * 0.4 + 0.05) * (edge * 1.4 + crease)
         + neon(hue + (1.0 - r) * 0.4) * inside * (0.18 + 0.5 * (1.0 - r))
         + mix(neon(hue + 0.45), vec3(1.0, 0.9, 0.7), 0.4) * exp(-r * 11.0) * (0.5 + 1.2 * C.bass);
}

// closest approach of ray segment [0,tmax] to segment a-b: (distance, t along ray, s along a-b)
vec3 raySeg(vec3 ro, vec3 rd, float tmax, vec3 a, vec3 b) {
    vec3 ba = b - a, oa = ro - a;
    float bb = dot(ba, ba), bd = dot(ba, rd), bo = dot(ba, oa), dO = dot(rd, oa);
    float s = clamp((bo - bd * dO) / max(bb - bd * bd, 1e-6), 0.0, 1.0);
    float t = clamp(bd * s - dO, 0.0, tmax);
    s = clamp(dot(ro + rd * t - a, ba) / bb, 0.0, 1.0);
    return vec3(length(ro + rd * t - a - ba * s), t, s);
}

// emitted light seen along ray segment ro + rd*[0,tmax] inside the cube.
// full = false for the mirror bounces: glyphs only (no glow halos, sprigs or leaves), they are dim anyway.
vec3 interior(vec3 ro, vec3 rd, float tmax, Ctx C, bool full) {
    const float BQ = 1.22;                                       // bouquet size inside the cube
    ro /= BQ; tmax /= BQ;
    vec3 acc = vec3(0.0);
    // dark core of the flower ball: hides the flowers on the far side so the front ones read cleanly
    {
        const float RC = 0.47;
        float b = dot(ro, rd), cc = dot(ro, ro) - RC * RC, hdisc = b * b - cc;
        if (hdisc > 0.0) {
            float t0 = -b - sqrt(hdisc);
            if (t0 > 0.0 && t0 < tmax) {
                vec3 ps = ro + rd * t0;
                float rim = pow(1.0 - abs(dot(normalize(ps), rd)), 3.0);
                acc += neon(skyHue(C.T, C.hueK, ps.y * 0.5 + 0.5, 0.7)) * (0.04 + 0.25 * rim) * (1.0 + 0.8 * C.bass);
                tmax = t0;
            }
        }
    }
    vec3 vu = normalize(cross(rd, vec3(0.0, 1.0, 0.0) + 1e-4)), vv = cross(rd, vu);   // view-plane basis for bursts
    for (int i = 0; i < NFL; i++) {
        vec3 c = gC[i], n = gN[i];
        float r = gR[i], id = gId[i], hue = gHue[i];
        vec3 oc = c - ro;
        float tc = clamp(dot(oc, rd), 0.0, tmax);
        float dc = length(oc - rd * tc);
        if (full) {
            if (dc < r * 3.5)
                acc += neon(hue + 0.15) * r * r / (dc * dc + r * r * 0.3) * (1.0 - smoothstep(r * 1.5, r * 3.5, dc))
                     * (0.003 + 0.016 * C.bass + 0.022 * gS[i]);
            // firework sprig rising from the upper flowers (the source's wispy tops)
            if (n.y > 0.35) {
                vec3 tip = c + normalize(n + vec3(0.0, 0.6, 0.0)) * (0.22 + 0.15 * id) * (1.0 + 0.3 * C.hat);
                vec3 sg = raySeg(ro, rd, tmax, c + n * r * 0.3, tip);
                acc += neon(hue - 0.15) * neonLine(sg.x, max(0.003, sg.y * C.px)) * 0.35;
                vec3 ot = tip - ro;
                float tt = clamp(dot(ot, rd), 0.0, tmax);
                vec3 off = (ro + rd * tt) - tip;
                float rb = length(off);
                if (rb < 0.12) {
                    float a = atan(dot(off, vv), dot(off, vu));
                    float sp = abs(fract(a / TAU * 13.0 + id) - 0.5) / 13.0 * TAU * rb;   // distance to nearest spoke
                    float tw = 0.6 + 0.4 * sin(C.T * 3.0 + id * 40.0) + 2.0 * C.high + 2.5 * C.hat;
                    acc += neon(hue + 0.2) * (neonLine(sp, 0.0025) * (1.0 - smoothstep(0.05, 0.1, rb))
                         + 0.0004 / (abs(rb - 0.09) * abs(rb - 0.09) + 0.0001) * 0.02) * tw * 0.6;
                }
            }
        }
        if (dc > r * 1.3) continue;
        float dn = dot(rd, n);
        if (abs(dn) < 1e-3) continue;
        float t = dot(c - ro, n) / dn;
        if (t < 0.0 || t > tmax) continue;
        vec3 pp = ro + rd * t - c;
        vec2 q = vec2(dot(pp, gU[i]), dot(pp, gV[i])) / r;
        q *= rot2(id * 6.0 + C.T * 0.05);
        float w = max(0.0022, t * C.px);
        vec3 g;
        if (i % 4 == 1)      g = roseGlyph(q, r, w, hue, C);
        else if (id > 0.45)  g = cosmosGlyph(q, 8.0 + floor(id * 5.0), r, w, hue, C);
        else                 g = blossomGlyph(q, r, w, hue, C);
        acc += g * (0.85 + 0.9 * gS[i]);
    }
    if (full) {
        // serrated leaves around the bottom, filled with a gradient
        for (int i = 0; i < NLEAF; i++) {
            float fi = float(i);
            float id = hash11(fi * 29.0 + 2.0);
            float a = fi * TAU / float(NLEAF) + 0.9;
            float ly = sin(fi * 2.1) * 0.6;
            vec3 out3 = normalize(vec3(cos(a) * sqrt(1.0 - ly * ly), ly, sin(a) * sqrt(1.0 - ly * ly)));
            vec3 c = out3 * 0.62;
            vec3 n = normalize(cross(out3, vec3(-sin(a), 0.0, cos(a))) + 0.1 * vec3(sin(C.T * 0.8 + fi), 0.0, cos(C.T * 0.7 + fi)));
            float dn = dot(rd, n);
            if (abs(dn) < 1e-3) continue;
            float t = dot(c - ro, n) / dn;
            if (t < 0.0 || t > tmax) continue;
            vec3 pp = ro + rd * t - c;
            const float R = 0.17;
            if (dot(pp, pp) > 1.96 * R * R) continue;
            vec3 lu = normalize(out3 - n * dot(out3, n));
            vec3 lv = cross(n, lu);
            vec2 q = vec2(dot(pp, lu), dot(pp, lv)) / R;
            float w = max(0.0022, t * C.px);
            float sd = sdVesica(vec2(q.y, q.x), 1.6, 1.25) + 0.035 * abs(sin(q.x * 9.0));   // serrated edge
            float inside = step(sd, 0.0);
            float rib = inside * neonLine(q.y * R, w);
            float veins = inside * neonLine((fract(q.x * 3.0 - abs(q.y) * 2.2 + 0.5) - 0.5) / 3.0 * R, w * 0.6) * 0.6;
            float hue = skyHue(C.T, C.hueK, 0.25, id) + 0.5;
            acc += neon(hue + q.x * 0.12) * (neonLine(sd * R, w) * 1.3 + rib * 0.8 + veins + inside * (0.12 + 0.12 * (1.0 - abs(q.x))));
        }
    }
    return acc * GLOW;
}

// neon paint on the glass (cube-local, so it turns with the cube): a splash on top, a ragged rim
// along the top edge of every side and fat drips running down from it, each ending in a bead.
// Drips creep down, then dry back; the kick runs down the paint as a pulse of light.
// Returns premultiplied colour + coverage.
vec4 glassPaint(vec3 p, vec3 n, Ctx C, float w) {
    if (n.y < -0.5) return vec4(0.0);
    if (n.y > 0.5) {
        float r = length(p.xz), a = atan(p.z, p.x);
        float R = 0.42 + 0.1 * sin(a * 5.0 + 1.0) + 0.06 * sin(a * 11.0 + C.T * 0.2) + 0.08 * C.bass;
        float d = r - R;
        float cov = 1.0 - smoothstep(-w, w, d);
        if (cov <= 0.0) return vec4(0.0);
        vec3 pc = neon(skyHue(C.T, C.hueK, 1.0, 0.5) + r * 0.3) * (0.45 + 0.6 * C.bass + 1.5 * C.beat * exp(-r * 4.0))
                + vec3(1.0) * 0.35 * (1.0 - smoothstep(0.0, 0.05, abs(d + 0.05)));
        return vec4(pc, 1.0) * cov * 0.9;
    }
    float face = abs(n.z) + (n.x + n.z > 0.0 ? 2.0 : 0.0);
    float s = dot(p, vec3(-n.z, 0.0, n.x));          // along the face
    float b = 1.0 - p.y;                             // below the top edge (0..2)
    const float CW = 0.14;
    float cell = floor(s / CW);
    float h = hash11(cell * 13.0 + face * 71.0 + 5.0), h2 = hash11(cell * 5.0 + face * 37.0 + 1.0);
    float lx = s - (cell + 0.5) * CW + (h2 - 0.5) * CW * 0.3;
    float grow = fract(C.T * (0.03 + 0.05 * h) + h2 * 5.0);
    float len = (0.12 + 1.5 * h * h) * smoothstep(0.0, 0.7, grow) + 0.06 * C.bass;
    float dry = smoothstep(0.85, 1.0, grow);
    float wd = CW * (0.08 + 0.16 * h2) * (1.0 - 0.4 * clamp(b / max(len, 0.01), 0.0, 1.0));
    float wob = 0.01 * sin(b * 11.0 + h * 30.0);
    float dBody = max(abs(lx - wob) - wd, b - len);
    float dBead = length(vec2(lx - wob, b - len)) - wd * 1.55;
    float d = h > 0.5 ? smin(dBody, dBead, 0.02) + dry * 0.15 : 1e3;
    float rim = 0.05 + 0.025 * sin(s * 13.0 + face * 2.0) + 0.015 * sin(s * 37.0);
    float dd = smin(d, b - rim, 0.03);
    float cov = 1.0 - smoothstep(-w, w, dd);
    if (cov <= 0.0) return vec4(0.0);
    float hue = skyHue(C.T, C.hueK, 1.0 - b * 0.5, h) + b * 0.2;
    float pulse = exp(-pow(b - C.tk * 1.2 - 0.05, 2.0) * 60.0) * C.beat;
    float gloss = (1.0 - smoothstep(0.0, wd * 0.5 + w, abs(lx - wob + wd * 0.4))) * step(rim, b);
    vec3 pc = neon(hue) * (0.45 + 2.0 * pulse + 0.4 * C.bass) + vec3(1.0, 0.96, 0.9) * gloss * 0.3;
    return vec4(pc, 1.0) * cov * 0.92;
}

// box [-1,1]^3: returns (tNear, tFar); entry normal in n
vec2 boxHit(vec3 ro, vec3 rd, out vec3 n) {
    vec3 m = 1.0 / rd;
    vec3 k = abs(m);
    vec3 t1 = -m * ro - k, t2 = -m * ro + k;
    float tN = max(max(t1.x, t1.y), t1.z), tF = min(min(t2.x, t2.y), t2.z);
    n = -sign(rd) * step(t1.yzx, t1.xyz) * step(t1.zxy, t1.xyz);
    return vec2(tN, tF);
}

// exit from inside the box: distance and outward normal
float boxExit(vec3 ro, vec3 rd, out vec3 n) {
    vec3 t = (sign(rd) - ro) / rd;
    float te = min(min(t.x, t.y), t.z);
    n = sign(rd) * step(t.xyz, t.yzx) * step(t.xyz, t.zxy);
    return te;
}

float fresnel(float cosi) { float f0 = 0.04; return f0 + (1.0 - f0) * pow(1.0 - clamp(cosi, 0.0, 1.0), 5.0); }

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = (2.0 * fragCoord - iResolution.xy) / iResolution.y;
    Ctx C = getCtx();
    Aud A; A.T = C.T; A.hueK = C.hueK; A.bass = C.bass; A.kick = C.beat; A.tk = C.tk;
    vec3 mw = modeWeights(iTime);
    float T = C.T;

    // camera:                   tumble   turntable+bob                 close-up drift
    float camDist = dot(mw, vec3(5.2,     5.6,                          3.9));
    float camY    = dot(mw, vec3(0.6,     0.9 + 0.8 * sin(T * 0.23),    0.3 + 0.4 * sin(T * 0.17)));
    float camX    = dot(mw, vec3(0.0,     0.0,                          1.1 * sin(T * 0.21)));
    float tumble  = dot(mw, vec3(1.0,     0.15,                         0.55));
    vec3 ro = vec3(camX, camY, camDist);
    vec3 ta = vec3(0.0, -0.1, 0.0);
    vec3 fw = normalize(ta - ro), rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0))), up = cross(rt, fw);
    float focal = 2.2 * (1.0 + 0.03 * C.beat);                     // small zoom punch on the kick
    vec3 rd = normalize(uv.x * rt + uv.y * up + focal * fw);
    C.px = 2.0 / (iResolution.y * focal);
    float pxWorld = C.px;

    // cube pose: spin about Y always, tumble on X/Z by mode; breathing scale + kick punch
    float yaw = T * 0.35 + C.rotX;
    float ax = tumble * (0.55 * sin(T * 0.31) + 0.35), az = tumble * 0.4 * sin(T * 0.23 + 1.0);
    mat3 M = mat3(cos(yaw), 0.0, -sin(yaw), 0.0, 1.0, 0.0, sin(yaw), 0.0, cos(yaw));
    M = M * mat3(1.0, 0.0, 0.0, 0.0, cos(ax), sin(ax), 0.0, -sin(ax), cos(ax));
    M = M * mat3(cos(az), sin(az), 0.0, -sin(az), cos(az), 0.0, 0.0, 0.0, 1.0);
    float S = 1.0 + 0.1 * sin(T * 0.6) + 0.06 * C.beat;           // grows and shrinks
    mat3 Mi = transpose(M);
    vec3 roL = Mi * ro / S, rdL = Mi * rd;
    C.px *= 1.0 / S;

    vec3 col;
    vec3 nE;
    vec2 tb = boxHit(roL, rdL, nE);
    bool hit = tb.x < tb.y && tb.y > 0.0;
    if (!hit) {
        col = studio(ro, rd, A, pxWorld, iChannel0, false);                           // background only where the cube isn't
    } else {
        setupFlowers(C);
        vec3 pE = roL + rdL * tb.x;
        float pxw = C.px * tb.x;
        // bevelled rims: tilt the normal near the edges so they catch the studio lights
        vec3 bev = smoothstep(1.0 - BEVEL, 1.0, abs(pE)) * sign(pE) * (1.0 - abs(nE));
        vec3 nB = normalize(nE + bev * 1.3);
        float F = fresnel(-dot(rdL, nB));
        // smudges: the surface isn't perfect, so reflections blur in patches
        vec2 fuv = vec2(dot(pE, nE.yzx), dot(pE, nE.zxy));
        float smudge = vnoise(fuv * 2.5 + nE.xy * 7.0) * vnoise(fuv * 7.0 + 3.0 + nE.z * 5.0);
        vec3 pEW = M * (pE * S);                                    // entry point in world space
        vec3 refl = envP(pEW, M * reflect(rdL, nB), 2.5 * smoothstep(0.3, 0.6, smudge));   // sharp, blurred only in smudge patches

        vec3 acc = vec3(0.0);
        float w = 1.0 - F;
        vec3 r1 = refract(rdL, nB, 1.0 / IOR);
        vec3 p = pE + r1 * 1e-3;
        float dist = 0.0;
        for (int b = 0; b < BOUNCES; b++) {
            vec3 nX;
            float te = boxExit(p, r1, nX);
            acc += w * exp(-(dist + te * 0.5) * ABSORB) * interior(p, r1, te, C, b == 0) * (b == 0 ? 1.0 : 0.3);   // mirrored copies stay faint
            dist += te;
            vec3 ab = exp(-dist * ABSORB);
            vec3 pX = p + r1 * te;
            vec4 pf = b == 0 ? glassPaint(pX, nX, C, C.px * (tb.x + dist)) : vec4(0.0);   // paint on the far faces, seen from inside
            vec3 pXW = M * (pX * S);
            acc += w * ab * pf.rgb * 0.7;
            vec3 rOut = refract(r1, -nX, IOR);
            float Fx = dot(rOut, rOut) < 0.5 ? 1.0 : fresnel(dot(r1, nX));
            if (Fx < 1.0) {
#if DISPERSION
                vec3 dR = refract(r1, -nX, IOR - 0.025), dB = refract(r1, -nX, IOR + 0.025);
                if (dot(dR, dR) < 0.5) dR = rOut;
                if (dot(dB, dB) < 0.5) dB = rOut;
                vec3 e = vec3(envP(pXW, M * dR, 0.0).r, envP(pXW, M * rOut, 0.0).g, envP(pXW, M * dB, 0.0).b);
#else
                vec3 e = envP(pXW, M * rOut, 0.0);
#endif
                acc += w * ab * (1.0 - Fx) * (1.0 - pf.a) * e;      // the studio, bent through the glass
            }
            w *= Fx * (1.0 - 0.7 * pf.a);
            if (w < 0.02) break;
            r1 = reflect(r1, nX);
            p = pX + r1 * 1e-3;
        }

        // glass edges: thin bright lines where two faces meet, flashing on kicks and hats
        vec3 q = abs(pE);
        float m2 = q.x + q.y + q.z - max(max(q.x, q.y), q.z) - min(min(q.x, q.y), q.z);   // second-largest
        float edge = exp(-(1.0 - m2) / (0.012 + 2.0 * pxw));
        vec3 edgeC = mix(vec3(0.85, 0.9, 1.0), neon(skyHue(T, C.hueK, pE.y * 0.5 + 0.5, 0.3)), 0.5);
        vec3 glass = acc + refl * F * 1.1 + edgeC * edge * (0.7 + 0.8 * C.beat + 0.5 * C.hat);

        // wet paint sits on top of the glass and is glossy itself
        vec4 pn = glassPaint(pE, nE, C, pxw);
        col = glass * (1.0 - pn.a) + pn.rgb + refl * 0.05 * pn.a;
    }

#if FLOOR_FOG
    // low neon mist hugging the floor, thicker and brighter on the bass, drifting in wisps
    {
        vec3 hiR = step(0.0, rd);                                   // the mist stops at the studio walls
        vec3 tR = (mix(vec3(-10.0, FLOOR_Y, WALL_Z), vec3(10.0, 6.0, 9.0), hiR) - ro) * (2.0 * hiR - 1.0) / max(abs(rd), 1e-5);
        float tEnd = hit ? tb.x * S : min(min(tR.x, tR.y), tR.z);
        if (rd.y < 0.0) tEnd = min(tEnd, (FLOOR_Y - ro.y) / rd.y);
        const float H = 0.3;
        float k = rd.y / H;
        float e0 = exp(-(ro.y - FLOOR_Y) / H);
        float amt = abs(k) > 1e-4 ? e0 * (1.0 - exp(-k * tEnd)) / k : e0 * tEnd;
        vec3 pw = ro + rd * tEnd;
        float wisp = vnoise(pw.xz * 0.7 + vec2(T * 0.25, 0.0)) * vnoise(pw.xz * 1.9 - vec2(0.0, T * 0.2));
        vec3 fogC = neon(skyHue(T, C.hueK, 0.1, 0.6)) * (0.012 + 0.035 * C.bass + 0.025 * C.beat);
        col += fogC * min(amt, 3.0) * (0.2 + 1.8 * wisp * wisp);
    }
#endif

    col *= 1.0 - 0.22 * dot(uv * 0.5, uv * 0.5);
    col = tonemapAgX(col * 1.15);
    col = linearToSrgb(col);
    col += ditherTPDF(fragCoord, iFrame);
    fragColor = vec4(col, 1.0);
}
