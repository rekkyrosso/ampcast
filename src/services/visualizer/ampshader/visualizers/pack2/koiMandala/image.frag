// https://www.shadertoy.com/view/sfXcWH
// =====================================================================================
//  KOI MANDALA  ::  IMAGE tab             (not a tunnel: looking straight down into a pond)
// =====================================================================================
//  Shadertoy setup for this tab:
// iChannel0: Buffer A (nearest, clamp)
//
//  A temple pond seen from directly above. The floor is a jewelled mosaic mandala. Three
//  rings of koi circle the centre in alternating directions, bodies curved along their
//  path like a yin-yang, each fish with scales, fins, eyes and its own coat (white and red,
//  gold, or black and orange). An ever-blooming lotus floats at the centre, lily pads drift
//  between the rings of fish, and everything under the surface bends through the ripples.
//
//  What the music does (all through Buffer A):
//    kick  -> ripple rings step outward one wavelength per kick (eased, so they surge and
//             never snap), ripple height, koi swim surge, lotus glow, eased hue step
//    mids  -> koi tail beat, lotus petals bloom outward, lily pads drift
//    highs -> sun glints on the water and caustic light on the mosaic
//    drop  -> caustics and colour intensify
// =====================================================================================

#define AA 2                 // 2 = 2x2 supersampling (recommended for final render). 1 = fast preview.
#define VIEW 1.12            // half-height of the view in pond units

vec4 gEnv, gPha, gBeat;
float gT, gHue, gPulse, gWig;

// Interlocking petal rows. p.x counts petals along a row, p.y counts rows.
float petalRows(vec2 p, out vec2 id)
{
    float k = floor(p.y), h = 0.0; id = vec2(0.0);
    for (int j = -1; j <= 1; j++)
    {
        float kk = k + float(j), sx = p.x + 0.5 * mod(kk, 2.0);
        vec2 d = vec2((fract(sx) - 0.5) * 2.0, (p.y - kk - 0.75) / 1.05);
        float e = 1.0 - dot(d, d);
        if (e > h) { h = e; id = vec2(kk, floor(sx)); }
    }
    return h;
}

// Water surface height.
float rip(vec2 p)
{
    float r = length(p);
    return (0.45 + 1.3 * gEnv.x) * 0.011 * sin(TAU * (r * 3.2 - gBeat.z - 0.10 * gT - 0.06 * gPha.y)) / (0.6 + r)
         + 0.0035 * sin(p.x * 9.0 + gT * 1.3) * sin(p.y * 11.0 - gT * 1.1);
}

// One ring of koi. Returns colour + coverage.
vec4 koiRing(vec2 p, float R0, float n, float L, float dir, float swim, float seed, float aa)
{
    float r = length(p), a = atan(p.y, p.x) * dir - swim / R0;
    float sec = TAU / n, k = floor(a / sec), sa = a - (k + 0.5) * sec;
    float id = mod(k, n) + seed * 10.0;
    float x = 0.5 - sa * R0 / L;                                        // 0 nose .. 1 tail root .. 1.33 fin tips
    if (x < -0.05 || x > 1.38 || abs(r - R0) > 0.3 * L) return vec4(0.0);
    float nn = (r - R0) - 0.055 * L * sin(x * 5.5 - gWig - id * 2.0) * smoothstep(0.1, 1.0, x);   // swimming wave
    float xb = clamp(x, 0.0, 1.0), an = abs(nn);
    float wb = L * 0.165 * pow(max(sin(PI * pow(xb, 0.62)), 0.0), 0.8) * (1.0 - 0.30 * xb);
    wb = max(wb, 0.02 * L * step(0.3, x));
    float body = smoothstep(wb, wb - aa, an) * step(0.0, x) * step(x, 1.02);
    // tail fin (forked) and pectoral fins
    float wt = 0.20 * L * smoothstep(0.93, 1.30, x) * step(x, 1.33);
    float tail = smoothstep(wt, wt - aa, an) * smoothstep(-aa, aa, an - 0.11 * L * smoothstep(1.12, 1.33, x)) * step(0.93, x);
    vec2 f = rot(-0.6) * vec2((x - 0.34) * L, an - wb - 0.025 * L);
    float pec = smoothstep(1.0, 0.8, length(f / (L * vec2(0.11, 0.045))));
    float fin = max(tail, pec) * (1.0 - body);

    // coat
    float pn = vnoise(vec2(x * 4.0 + id * 7.3, nn / L * 8.0 + id * 3.1)), pk = vnoise(vec2(x * 7.0 + id * 2.3, nn / L * 12.0 - id * 5.1));
    float v = fract(id * 0.618 + seed);
    vec3 white = vec3(1.0, 0.95, 0.88), red = vec3(1.0, 0.30, 0.04), gold = vec3(1.0, 0.62, 0.10), ink = vec3(0.03, 0.03, 0.05);
    vec3 col = v < 0.34 ? mix(white, red, smoothstep(0.48, 0.56, pn))
             : v < 0.67 ? mix(gold, white, 0.5 * smoothstep(0.5, 0.7, pn))
                        : mix(mix(ink, red, smoothstep(0.50, 0.58, pn)), white, smoothstep(0.66, 0.72, pk));
    vec2 sid; float sc = petalRows(vec2(nn / L * 22.0, x * 26.0), sid);
    float hg = sqrt(max(0.0, 1.0 - nn * nn / (wb * wb)));
    col *= (0.80 + 0.25 * sc) * (0.45 + 0.65 * hg);
    col += spectrum(x * 1.5 + gHue + id) * (1.0 - sc) * 0.20 * hg;                                 // pearly scale edges
    col += vec3(1.0) * pow(hg, 10.0) * 0.22;                                                        // wet highlight down the back
    col = mix(col, vec3(0.0), smoothstep(0.016 * L, 0.010 * L, length(vec2((x - 0.085) * L, an - 0.55 * wb))));   // eyes
    vec3 gc = pal(gHue + id * 0.2); col += gc * gc * 0.30 * gEnv.x * hg;
    vec3 fc = mix(col, white, 0.35) * (0.80 + 0.20 * sin(nn / L * 90.0));
    return vec4(mix(fc, col, body), max(body, fin * 0.6));
}

// One ring of lily pads. Returns colour + coverage.
vec4 padRing(vec2 p, float R0, float n, float rad, float ang0, float seed, float aa)
{
    float r = length(p), a = atan(p.y, p.x) - ang0, sec = TAU / n, k = floor(a / sec), sa = a - (k + 0.5) * sec;
    float id = mod(k, n) + seed;
    vec2 c = rot(id * 2.4 + 0.25 * sin(gT * 0.3 + id)) * vec2(r * cos(sa) - R0, r * sin(sa));
    float rd = rad * (0.85 + 0.3 * hash11(id + 1.0)), d = length(c) - rd, la = atan(c.y, c.x);
    float al = smoothstep(aa, -aa, d) * smoothstep(aa, -aa, 0.22 * c.x - abs(c.y));               // disc with a wedge cut out
    float rr = length(c) / rd;
    vec3 tint = pal(gHue + 0.75 + id * 0.1);
    vec3 col = mix(vec3(0.04, 0.30, 0.14), vec3(0.30, 0.78, 0.22), rr) * (0.82 + 0.18 * cos(la * 16.0)) + 0.12 * tint * tint;
    col *= 0.75 + 0.35 * smoothstep(0.75, 1.0, rr);                                                 // curled rim
    // a bud on every other pad
    float bud = smoothstep(0.22 * rd, 0.18 * rd, length(c + vec2(0.3, 0.1) * rd)) * step(0.5, fract(id * 0.5));
    col = mix(col, vec3(1.0, 0.45, 0.70) * (0.8 + 0.6 * gEnv.x), bud);
    return vec4(col, al);
}

vec3 scene(vec2 p, float aa)
{
    // water surface slope, used both to bend what is underneath and to catch the sun
    float e = 0.004, h0 = rip(p);
    vec2 g = (vec2(rip(p + vec2(e, 0.0)), rip(p + vec2(0.0, e))) - h0) / e;
    vec2 pu = p + g * 0.055;
    float r = length(pu), a = atan(pu.y, pu.x);

    // ---- mosaic mandala floor ----
    vec2 id; float N = 24.0, L = 1.0 / log(1.0 + TAU / N * 1.5);
    float hp = petalRows(vec2((a + 0.03 * gT) * N / TAU, log(r + 1e-3) * L), id);
    vec3 col = pal(gHue + id.x * 0.11 + 0.37 * mod(id.y, 2.0)); col *= col;
    col *= 0.25 + 0.75 * smoothstep(0.0, 0.22, hp);                                              // dark grout
    col *= (0.55 + 0.45 * hp) * vec3(0.55, 0.85, 0.95) * (1.0 - 0.18 * r);                         // seen through water

    float swA = 0.10 * gT + 0.55 * gPha.x + 0.10 * gPha.y, swB = 0.13 * gT + 0.75 * gPha.x + 0.10 * gPha.y;
    float padA = 0.03 * gT + 0.05 * gPha.y;
    vec2 so = vec2(0.035, -0.045);                                                                 // shadow offset (sun from upper left)

    // shadows on the floor from fish and pads
    float sh = koiRing(pu + so, 0.42, 2.0, 0.50, 1.0, swA, 0.1, aa * 4.0).a;
    sh = max(sh, koiRing(pu + so, 0.85, 3.0, 0.60, -1.0, swB, 0.4, aa * 4.0).a);
    sh = max(sh, koiRing(pu + so, 1.38, 5.0, 0.62, 1.0, swB * 1.2, 0.7, aa * 4.0).a);
    sh = max(sh, padRing(p + so * 1.6, 1.115, 6.0, 0.15, padA, 0.0, aa * 4.0).a);
    sh = max(sh, padRing(p + so * 1.6, 0.635, 3.0, 0.105, -padA * 1.3 + 1.0, 20.0, aa * 4.0).a);
    sh = max(sh, smoothstep(0.30, 0.24, length(p + so * 1.6)));
    col *= 1.0 - 0.55 * sh;

    // caustic light (highs)
    float cn = fbm(pu * 2.5 + vec2(0.15 * gT, -0.10 * gT));
    float ca = pow(1.0 - abs(2.0 * fbm(pu * 3.0 + vec2(-0.12 * gT, 0.17 * gT) + 0.7 * cn) - 1.0), 6.0);
    col += ca * vec3(0.7, 1.0, 0.9) * (0.05 + 0.40 * gEnv.z + 0.15 * gEnv.w) * (1.0 - 0.6 * sh);

    // ---- koi ----
    vec4 k1 = koiRing(pu, 1.38, 5.0, 0.62, 1.0, swB * 1.2, 0.7, aa); col = mix(col, k1.rgb, k1.a);
    vec4 k2 = koiRing(pu, 0.85, 3.0, 0.60, -1.0, swB, 0.4, aa);      col = mix(col, k2.rgb, k2.a);
    vec4 k3 = koiRing(pu, 0.42, 2.0, 0.50, 1.0, swA, 0.1, aa);       col = mix(col, k3.rgb, k3.a);
    col = mix(col, col * vec3(0.75, 0.95, 1.05), 0.5);                                             // water tint over everything below

    // ---- on the surface: lily pads and the lotus ----
    vec4 p1 = padRing(p, 1.115, 6.0, 0.15, padA, 0.0, aa);              col = mix(col, p1.rgb, p1.a);
    vec4 p2 = padRing(p, 0.635, 3.0, 0.105, -padA * 1.3 + 1.0, 20.0, aa); col = mix(col, p2.rgb, p2.a);

    float lr = length(p), la = atan(p.y, p.x) + 0.05 * gT;
    if (lr < 0.30)
    {
        vec2 li; float hl = petalRows(vec2(la * 8.0 / TAU, log(lr / 0.27 + 1e-3) * 1.7 - 0.05 * gT - 0.30 * gPha.y), li);
        float lm = smoothstep(0.27, 0.25, lr) * smoothstep(0.0, 0.05, hl) * smoothstep(0.022, 0.03, lr);
        vec3 lc = mix(vec3(1.0, 0.96, 0.92), vec3(1.0, 0.25, 0.55), smoothstep(0.03, 0.26, lr)) + 0.15 * pal(gHue + li.x * 0.2);
        lc *= 0.22 + 1.0 * hl; lc = mix(lc, lc * vec3(1.0, 0.35, 0.6), smoothstep(0.35, 0.0, hl)); lc += lc * (0.25 + 1.2 * gEnv.x) * smoothstep(0.20, 0.0, lr);
        col = mix(col, lc, lm);
        col = mix(col, vec3(1.0, 0.80, 0.15) * (0.8 + 0.4 * sin(la * 20.0)), smoothstep(0.034, 0.028, lr));   // stamens
    }

    // ---- sun on the ripples ----
    vec3 n = normalize(vec3(-g * 5.0, 1.0));
    float gl = pow(max(dot(n, normalize(vec3(-0.25, 0.35, 0.90))), 0.0), 400.0);
    float wet = 1.0 - max(p1.a, p2.a);
    col += vec3(1.0, 0.97, 0.9) * gl * (0.30 + 1.4 * gEnv.z) * wet;
    col += spectrum(dot(g, vec2(2.0, 3.0)) + gHue) * dot(g, g) * 2.2 * wet;                         // oil-film colour on steep ripples
    return col;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord)
{
    gEnv = A_ENV(iChannel0); gPha = A_PHASE(iChannel0); gBeat = A_BEAT(iChannel0);
    gPulse = beatPulse(gBeat.x);
    gT   = iTime;
    gHue = 0.008 * iTime + 0.06 * gBeat.z;
    gWig = 3.0 * iTime + 7.0 * gPha.y + 3.0 * gPha.x;

    float zoom = VIEW * (1.0 - 0.03 * gEnv.x + 0.04 * sin(gT * 0.09));
    float turn = 0.02 * gT + 0.03 * gPha.y;
    float aa = 1.5 * zoom / iResolution.y;

    vec3 col = vec3(0.0);
    for (int j = 0; j < AA; j++) for (int i = 0; i < AA; i++)
    {
        vec2 uv = (fragCoord + (vec2(i, j) + 0.5) / float(AA) - 0.5 - 0.5 * iResolution.xy) / iResolution.y;
        col += scene(rot(turn) * uv * 2.0 * zoom, aa);
    }
    col /= float(AA * AA);

    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(lum), col, 1.15 + 0.2 * gEnv.w);
    vec2 v = fragCoord / iResolution.xy - 0.5;
    col *= 1.0 - 0.55 * dot(v, v);
    col = 1.25 * col / (1.0 + 0.35 * col);
    fragColor = vec4(pow(max(col, 0.0), vec3(0.4545)), 1.0);
}
