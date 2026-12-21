// https://www.shadertoy.com/view/NcjcWd
// =====================================================================
// NEON GLASS BOUQUET - Common tab
// Procedural neon flowers sealed in a rotating glass cube.
// Paste this whole tab into Shadertoy's "Common".
// =====================================================================

// ---------------- switches ----------------
#define AUDIO_REACTIVE 1     // 1 = Buffer A drives everything from the music, 0 = runs on iTime only
#define PARALLAX_MODE  0     // 0 auto-cycle | 1 tumble | 2 turntable + camera bob | 3 close-up drift
#define BG_MODE        1     // 0 pure black (for compositing) | 1 dark studio with glowing floor
#define BOUNCES        3     // light bounces inside the glass (1 = plain refraction, 3 = mirrored depth)
#define IOR            1.5   // glass index of refraction
#define CYCLE_SECONDS  8.0   // one backward lap of the colour wheel (the source clip is 8 s)
#define GLOW           1.0   // overall neon intensity
#define BEAT_THRESH    1.25  // Buffer A: bass must beat its slow average by this factor to count as a kick

// ---------------- library (gokayfem/shader-skills, MIT) ----------------

// Library code below is bundled from shader-skills (MIT): https://github.com/gokayfem/shader-skills
// ---- shader-skills library: common ----
const float TAU = 6.28318530717959;
// 2D rotation matrix. `rot2(a) * v` rotates v counter-clockwise by a radians. (cos, sin) is renormalized because GLSL ES leaves trig precision undefined: on SwiftShader and some mobile GPUs a raw cos/sin pair is far enough from unit length that rotations stop preserving distances.
mat2 rot2(float a) {
    vec2 cs = normalize(vec2(cos(a), sin(a)));
    return mat2(cs.x, cs.y, -cs.y, cs.x);
}

// ---- shader-skills library: hash ----
// PCG-style 1D integer hash.
uint pcgHash(uint v) {
    uint state = v * 747796405u + 2891336453u;
    uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
    return (word >> 22u) ^ word;
}
// 3D integer hash, three decorrelated outputs.
uvec3 pcg3d(uvec3 v) {
    v = v * 1664525u + 1013904223u;
    v.x += v.y * v.z;
    v.y += v.z * v.x;
    v.z += v.x * v.y;
    v ^= v >> 16u;
    v.x += v.y * v.z;
    v.y += v.z * v.x;
    v.z += v.x * v.y;
    return v;
}
// Map a uint to [0,1) using the top 24 bits, so the result can never round up to 1.0.
float uintToUnit(uint h) { return float(h >> 8u) * (1.0 / 16777216.0); }
vec2 uintToUnit(uvec2 h) { return vec2(h >> 8u) * (1.0 / 16777216.0); }
vec3 uintToUnit(uvec3 h) { return vec3(h >> 8u) * (1.0 / 16777216.0); }
vec4 uintToUnit(uvec4 h) { return vec4(h >> 8u) * (1.0 / 16777216.0); }
// Random float in [0,1) for an integer-valued input.
float hash11(float p) { return uintToUnit(pcgHash(uint(int(floor(p))))); }
// Random vec2 in [0,1)^2 for an integer-valued 2D input.
vec2 hash22(vec2 p) {
    ivec2 q = ivec2(floor(p));
    return uintToUnit(pcg3d(uvec3(q.x, q.y, 0x2545u))).xy;
}

// ---- shader-skills library: sdf2d ----
// Vesica (lens): intersection of two circles of radius r whose centers sit at (+-d, 0). Points along Y. Needs d < r.
float sdVesica(vec2 p, float r, float d) {
    p = abs(p);
    float b = sqrt(r * r - d * d);
    return ((p.y - b) * d > p.x * b) ? length(p - vec2(0.0, b))
                                     : length(p - vec2(-d, 0.0)) - r;
}

// ---- shader-skills library: domain ----
// Polar repetition into n sectors around the origin. Returns the point rotated into the sector centered on +X. Single evaluation: exact for shapes symmetric about their sector's center line. For asymmetric or per-sector-varying shapes, evaluate this sector and its neighbor and take the min (see references/sdf-library-guide.md).
vec2 domPolar(vec2 p, float n) {
    if (dot(p, p) < 1e-20) return p;
    float sector = TAU / n;
    float id = floor(atan(p.y, p.x) / sector + 0.5);
    return rot2(-id * sector) * p;
}

// ---- shader-skills library: color ----
// Exact sRGB decode (EOTF): encoded [0,1] -> linear.
vec3 srgbToLinear(vec3 c) {
    c = max(c, 0.0);
    return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
}
// Exact sRGB encode (OETF): linear -> display [0,1]. Apply exactly once, after tonemapping. pow(c, 1/2.2) is visibly wrong near black (0.001 encodes to 0.013 here vs 0.043 with 2.2).
vec3 linearToSrgb(vec3 c) {
    c = max(c, 0.0);
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
// Cosine palette a + b * cos(2 pi (c t + d)). Output is display-like (sRGB-ish), so decode it for albedo. Integer c values loop seamlessly over t in [0,1].
vec3 cosinePalette(float t, vec3 a, vec3 b, vec3 c, vec3 d) {
    return a + b * cos(TAU * (c * t + d));
}

// ---- shader-skills library: tonemap ----
// AgX: log encoding plus a sigmoid inside an inset/outset gamut. Mid-grey 0.18 maps to about 0.5 display. Minimal implementation after Troy Sobotka's AgX and Benjamin Wrensch's polynomial fit (both MIT).
vec3 tonemapAgX(vec3 c) {
    const mat3 inset = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051,
                            0.0784335999999992, 0.878468636469772, 0.0784336,
                            0.0792237451477643, 0.0791661274605434, 0.879142973793104);
    const mat3 outset = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438,
                             -0.0980208811401368, 1.15190312990417, -0.0980434501171241,
                             -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
    const float minEv = -12.47393, maxEv = 4.026069;
    c = inset * max(c, 0.0);
    c = clamp((log2(max(c, 1e-10)) - minEv) / (maxEv - minEv), 0.0, 1.0);
    vec3 x2 = c * c, x4 = x2 * x2;
    c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + 0.4298 * x2 + 0.1191 * c - 0.00232;
    c = outset * c;
    return pow(max(c, 0.0), vec3(2.2));
}

// ---- shader-skills library: post ----
// Triangular-PDF dither of +-1 LSB for 8-bit output. Add AFTER linearToSrgb, right before writing fragColor.
vec3 ditherTPDF(vec2 fragCoord, int frame) {
    vec2 r = hash22(vec2(floor(fragCoord) + 7919.0 * float(frame % 1024)));
    return vec3((r.x + r.y - 1.0) / 255.0);
}

// ---- shader ----

// ---------------- shared constants ----------------
#define PI 3.14159265

// neon rainbow: increasing t walks the wheel BACKWARDS (violet -> blue -> cyan -> green -> yellow -> red)
vec3 neon(float t) {
    vec3 c = cosinePalette(t, vec3(0.5), vec3(0.5), vec3(1.0), vec3(0.0, 0.33, 0.67));
    return srgbToLinear(c) * 1.15 + 0.02;
}

// the clip's colour wave: h = 0 at the bottom, 1 at the top; id = per-element 0..1
float skyHue(float time, float hueKick, float h, float id) {
    return time / CYCLE_SECONDS + hueKick + (1.0 - h) * 0.11 + (id - 0.5) * 0.45;
}



// =====================================================================
// v2 additions: studio for the glass to reflect/refract (rendered by Cubemap A, and directly
// by Image for the background), paint dripping down the back wall, floor spectrum ring.
// =====================================================================
#define FLOOR_Y   -1.9
#define WALL_Z    -6.5
#define WALL_PAINT 1     // neon paint dripping down the studio back wall
#define EQ_RING    1     // spectrum ring of light bars on the floor round the cube
#define FLOOR_FOG  1     // low neon mist on the floor, pushed by the bass
#define DISPERSION 1     // rainbow fringes where light leaves the glass
#define BEVEL      0.07  // width of the rounded glass rims
#define ABSORB     vec3(0.06, 0.018, 0.034)  // glass tint per unit of thickness (greenish, like real glass)

struct Aud { float T, hueK, bass, kick, tk; };

// Buffer A row 1 (64-bin smoothed spectrum), x in 0..1. Pass Buffer A's channel in.
float specAt(sampler2D bufA, float x) {
#if AUDIO_REACTIVE
    return texelFetch(bufA, ivec2(int(clamp(x, 0.0, 1.0) * 63.0 + 0.5), 1), 0).x;
#else
    return 0.0;
#endif
}

float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float n = i.x + i.y * 57.0;
    return mix(mix(hash11(n), hash11(n + 1.0), f.x), mix(hash11(n + 57.0), hash11(n + 58.0), f.x), f.y);
}

// neon paint running down the back wall. p = (x, y) on the wall, px = pixel footprint there.
// Drips creep down, grow a fat bead, then dry back up; every kick sends a pulse of light down them.
// Returns premultiplied colour + coverage.
vec4 wallPaint(vec2 p, Aud A, float px) {
    vec4 acc = vec4(0.0);
    for (int L = 0; L < 2; L++) {
        float fl = float(L);
        float cw = 0.62 - 0.2 * fl;
        float x = p.x + fl * 0.31;
        float cell = floor(x / cw);
        float h = hash11(cell * 7.0 + fl * 101.0 + 3.0), h2 = hash11(cell * 3.0 + fl * 57.0 + 11.0);
        if (h2 < 0.18) continue;
        float lx = x - (cell + 0.5) * cw + (h - 0.5) * cw * 0.4;
        float top = 4.3 - fl * 0.25 + 0.2 * sin(cell * 1.7);
        float b = top - p.y;
        float grow = fract(A.T * (0.010 + 0.018 * h) + h2 * 3.1);
        float len = (0.6 + 6.4 * h * h) * smoothstep(0.0, 0.8, grow) + 0.25 * A.bass;
        float dry = smoothstep(0.86, 1.0, grow);
        float wd = (0.025 + 0.05 * h2) * (1.0 - 0.45 * clamp(b / max(len, 0.01), 0.0, 1.0)) * (1.0 - fl * 0.3);
        float wob = 0.035 * sin(b * 1.9 + h * 21.0);
        float dBody = max(abs(lx - wob) - wd, max(-b, b - len));
        float dBead = length(vec2(lx - wob, b - len)) - wd * 1.5;
        float d = smin(dBody, dBead, 0.04) + dry * 0.12;
        float cov = 1.0 - smoothstep(-px, px, d);
        if (cov <= 0.0) continue;
        float hue = skyHue(A.T, A.hueK, 0.5, h) + fl * 0.17;
        float pulse = exp(-pow(b - A.tk * 2.6 - h * 0.4, 2.0) * 5.0) * A.kick;
        float gloss = 1.0 - smoothstep(0.0, wd * 0.45 + px, abs(lx - wob + wd * 0.35));
        vec3 pc = neon(hue) * (0.35 + 1.8 * pulse + 0.3 * A.bass) + vec3(1.0, 0.95, 0.9) * gloss * 0.35;
        acc = vec4(pc, 1.0) * cov + acc * (1.0 - cov);
    }
    // the ragged paint line the drips come from
    float bandY = 4.25 + 0.18 * sin(p.x * 0.8) + 0.1 * sin(p.x * 2.3 + 1.0) + 0.05 * sin(p.x * 7.0);
    float covB = smoothstep(-px, px, p.y - bandY) * (1.0 - smoothstep(5.3, 5.6, p.y));
    vec3 bc = neon(skyHue(A.T, A.hueK, 0.6, 0.5 + 0.5 * sin(p.x * 0.3))) * (0.3 + 0.25 * A.bass);
    return vec4(bc, 1.0) * covB + acc * (1.0 - covB);
}

// the studio around the cube, seen from o along d (world space, cube at the origin).
// px = pixel footprint per unit distance, bufA = Buffer A (for the floor spectrum ring).
// cheap = true for the cubemap: skips the wet-floor mirror, which the glass blurs away anyway.
vec3 studio(vec3 o, vec3 d, Aud A, float px, sampler2D bufA, bool cheap) {
    vec3 tb = (vec3(d.x > 0.0 ? 10.0 : -10.0, d.y > 0.0 ? 6.0 : FLOOR_Y, d.z > 0.0 ? 9.0 : WALL_Z) - o) / d;
    float t = min(min(tb.x, tb.y), tb.z);
    vec3 p = o + d * t;
    vec3 glowC = neon(skyHue(A.T, A.hueK, 0.5, 0.5)) + neon(skyHue(A.T, A.hueK, 0.5, 0.9));
    vec3 col = vec3(0.01, 0.01, 0.013) * (0.6 + 0.4 * smoothstep(FLOOR_Y, 6.0, p.y));
    if (t == tb.y && d.y < 0.0) {
        // ---- floor: glow pool + caustics under the cube, spectrum ring, wet mirror of the wall
        float r = length(p.xz);
        col = vec3(0.006) * (1.0 - 0.6 * exp(-r * r * 3.0));
        float caus = sin(p.x * 6.0 + sin(p.z * 5.0 + A.T) * 2.0) * sin(p.z * 6.5 + sin(p.x * 4.0 - A.T * 0.8) * 2.0);
        col += glowC * 0.2 * exp(-r * r * 0.9) * (0.7 + 0.6 * A.bass) * (0.7 + 0.6 * caus * caus);
#if EQ_RING
        float u = abs(atan(p.z, p.x)) / PI;
        const float NB = 40.0;
        float s = specAt(bufA, (floor(u * NB) + 0.5) / NB * 0.85);
        float inSeg = 1.0 - smoothstep(0.3, 0.42, abs(fract(u * NB) - 0.5));
        float r0 = 2.0, r1 = r0 + 0.15 + 1.6 * s;
        float bar = smoothstep(r0 - 0.02, r0, r) * (1.0 - smoothstep(r1 - 0.03, r1, r)) * inSeg;
        float tip = exp(-pow((r - r1) / 0.05, 2.0)) * inSeg;
        vec3 ec = neon(skyHue(A.T, A.hueK, 0.2, u));
        col += ec * (bar * (0.2 + 0.9 * s) + tip * 1.4) + ec * 0.05 * exp(-abs(r - r0) * 3.0) * (0.3 + s);
#endif
#if WALL_PAINT
        float tw = (WALL_Z - p.z) / d.z;
        if (d.z < 0.0 && !cheap) {
            vec3 pw = p + vec3(d.x, -d.y, d.z) * tw;
            if (pw.y < 6.0) col += wallPaint(pw.xy, A, px * (t + tw) * 4.0 + 0.03).rgb * 0.2 * exp(-(pw.y - FLOOR_Y) * 0.25)
                                 * (1.0 - smoothstep(6.0, 9.5, abs(pw.x)));   // fade out before the corners: no hard-edged ghost panel
        }
#endif
    } else if (t == tb.z && d.z < 0.0) {
        // ---- back wall: rough dark plaster, floor glow spilling up, paint drips
        float n = vnoise(p.xy * 3.0) * 0.5 + vnoise(p.xy * 11.0) * 0.25;
        col = vec3(0.012, 0.012, 0.016) * (0.7 + 0.6 * n);
        col += glowC * 0.03 * exp(-pow(p.y - FLOOR_Y, 2.0) * 0.4) * exp(-p.x * p.x * 0.05);
#if WALL_PAINT
        vec4 wp = wallPaint(p.xy, A, px * t);
        col = col * (1.0 - wp.a) + wp.rgb;
#endif
    } else if (t == tb.y) {
        // ---- ceiling softbox: the big soft highlight that slides across the glass
        vec2 q = abs(p.xz - vec2(-2.5, 0.5)) - vec2(1.4, 2.2);
        col += vec3(1.0, 0.97, 0.92) * 3.5 * (1.0 - smoothstep(-0.3, 0.05, max(q.x, q.y)));
    } else if (t == tb.x && d.x > 0.0) {
        // ---- right wall: same plaster as the back wall (no hard corner), tall strip light
        col = vec3(0.012, 0.012, 0.016) * (0.7 + 0.6 * (vnoise(p.zy * 3.0) * 0.5 + vnoise(p.zy * 11.0) * 0.25))
            + glowC * 0.03 * exp(-pow(p.y - FLOOR_Y, 2.0) * 0.4) * exp(-p.z * p.z * 0.05);
        col += vec3(0.85, 0.9, 1.0) * 2.4 * (1.0 - smoothstep(0.15, 0.3, abs(p.z - 0.5)))
             * smoothstep(-1.0, 0.0, p.y) * (1.0 - smoothstep(4.0, 5.0, p.y));
    } else if (t == tb.x) {
        // ---- left wall: same plaster, two coloured neon tubes
        col = vec3(0.012, 0.012, 0.016) * (0.7 + 0.6 * (vnoise(p.zy * 3.0) * 0.5 + vnoise(p.zy * 11.0) * 0.25))
            + glowC * 0.03 * exp(-pow(p.y - FLOOR_Y, 2.0) * 0.4) * exp(-p.z * p.z * 0.05);
        float tube = exp(-pow((p.y - 1.2) / 0.06, 2.0)) + exp(-pow((p.y - 2.6) / 0.06, 2.0));
        col += neon(skyHue(A.T, A.hueK, 0.8, 0.2)) * tube * (1.2 + 1.5 * A.bass);
    } else {
        // ---- wall behind the camera: a ring light that flashes on kicks
        float rr = length(p.xy - vec2(0.0, 1.0));
        col += vec3(1.0) * exp(-pow((rr - 1.6) / 0.08, 2.0)) * (0.8 + 2.5 * A.kick);
    }
    return col;
}
