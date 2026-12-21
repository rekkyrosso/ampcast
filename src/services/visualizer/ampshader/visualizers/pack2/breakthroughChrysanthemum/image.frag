// https://www.shadertoy.com/view/s3ySzz
// ============================================================
//  BREAKTHROUGH // Chrysanthemum Engine  -  Image tab
//  iChannel0 = Buffer A (audio analyser). Read with texelFetch only.
//  Scenes: 0 breathing hyperlattice, 1 kaleido jewel entity (orbit),
//          2 neon mushroom field, 3 armillary gyroscope storm, 4 chrysanthemum mandala
//  Scene changes hide behind a chrysanthemum bloom out of the core.
// ============================================================

float A_bass, A_mid, A_high, A_beat, A_at, A_hue, A_rot, A_pal, A_palF;
float gT, gCamZ, gEm, gMat, gTrap;
int   gScene;
vec4  gW;            // parallax weights: serpent, helix, breathe, orbit
mat2  gJR1, gJR2, gJS1, gJS2, gHR;   // per-frame rotations hoisted out of the SDFs

void readAudio(){
#if AUDIO_REACTIVE
    vec4 a = texelFetch(iChannel0, ivec2(0, 0), 0);
    vec4 b = texelFetch(iChannel0, ivec2(1, 0), 0);
    vec4 c = texelFetch(iChannel0, ivec2(2, 0), 0);
    A_bass = a.x; A_mid = a.y; A_high = a.z; A_beat = a.w;
    A_at = b.x; A_hue = b.y; A_rot = b.z; A_pal = c.x; A_palF = c.y;
#else
    float t = iTime;
    A_bass = .35 + .12 * sin(t * 1.3); A_mid = .4 + .1 * sin(t * .7); A_high = .3; A_beat = 0.;
    A_at = t; A_hue = t * .03; A_rot = t * .05;
    A_pal = floor(t / 6.5); A_palF = mod(t, 6.5);
#endif
}

float spec(float x){
#if AUDIO_REACTIVE
    return texelFetch(iChannel0, ivec2(int(clamp(x, 0., .999) * 64.), 1), 0).x;
#else
    return .35 + .25 * sin(x * 17. + iTime * 1.7);
#endif
}

vec3 pal(float x){
    int i0 = int(mod(A_pal, 6.));
    vec3 c = cpal(x, i0);
    if (A_palF < .35) c = mix(cpal(x, int(mod(A_pal + 5., 6.))), c, smoothstep(0., .35, A_palF));
    return c;
}

vec4 oneHot(int m){ return vec4(equal(ivec4(m), ivec4(1, 2, 3, 4))); }
vec4 parallaxWeights(float t){
#if PARALLAX_MODE == 0
    float c = t / 9.;
    return mix(oneHot(int(mod(floor(c), 5.))), oneHot(int(mod(floor(c) + 1., 5.))), smoothstep(.72, 1., fract(c)));
#else
    return oneHot(PARALLAX_MODE - 1);
#endif
}

vec2 path(float z){ return gW.x * vec2(sin(z * .23) * .75, sin(z * .17 + 1.3) * .6); }

vec3 warpP(vec3 p){                                      // weights are per-frame, so these branches are coherent
    if (gW.x > 0.) p.xy -= path(p.z);                    // field bends with the camera path
    if (gW.y > 0.) p.xy *= rot((p.z - gCamZ) * .11 * gW.y);   // helix twist, grows with depth
    if (gW.z > 0.) p.z += gW.z * .8 * sin(p.z * .3 - gT * 1.7); // accordion breathing (monotonic)
    return p;
}

// ---------------- SDF pieces ----------------
float sdTorus(vec3 p, float R, float r){ return length(vec2(length(p.xz) - R, p.y)) - r; }
float sdEll(vec3 p, vec3 r){ float k0 = length(p / r), k1 = length(p / (r * r)); return k0 * (k0 - 1.) / k1; }

float mapLattice(vec3 p){
    p += .12 * sin(p.zxy * 1.7 + gT * 1.3);              // living, breathing lattice
    vec3 q = mod(p, 2.) - 1.;
    float rod  = min(min(length(q.xy), length(q.yz)), length(q.xz)) - .05;
    vec3 bq = q; bq.z = fract(p.z * 3.) - .5;           // bead rings along z rods
    float bead = length(vec2(length(q.xy) - .07, bq.z * .33)) - .025;
    rod = min(rod, bead);
    float node = length(q) - (.14 + .12 * A_bass);
    gEm = node; gMat = node < rod ? 1. : 0.;
    return min(rod, node);
}

float sdJewel(vec3 p){
    p.xz *= gJS1; p.xy *= gJS2;
    // urchin spikes along the 6 axis + 8 diagonal directions, pumping with bass
    vec3 q = abs(p);
    if (q.x < q.y) q.xy = q.yx;
    if (q.x < q.z) q.xz = q.zx;
    float L = 2.1 + .7 * A_bass;
    float ax = length(q.yz) - .06 * clamp(1. - q.x / L, 0., 1.);
    ax = max(ax, q.x - L);
    vec3 dg = normalize(vec3(1));
    vec3 pa = abs(p);
    float t = clamp(dot(pa, dg), 0., L * .8);
    float dgl = length(pa - dg * t) - .05 * (1. - t / (L * .8));
    float spikes = min(ax, dgl);
    float s = 1.;
    gTrap = 1e3;
    vec3 off = vec3(1.5 + .2 * sin(gT * .4), 1.0 + .15 * A_bass, .5 + .25 * sin(gT * .27));
    for (int i = 0; i < 3; i++) {
        p = abs(p);
        if (p.x < p.y) p.xy = p.yx;
        if (p.x < p.z) p.xz = p.zx;
        if (p.y < p.z) p.yz = p.zy;
        p.xy *= gJR1; p.yz *= gJR2;
        p = p * 2. - off;
        s *= 2.;
        gTrap = min(gTrap, length(p) / s);
    }
    vec3 b = abs(p) - vec3(1.1, .3, .3);
    return min((length(max(b, 0.)) + min(max(b.x, max(b.y, b.z)), 0.)) / s, spikes);
}
float mapJewel(vec3 p){
    float j = sdJewel(p / .72) * .72;
    vec3 rp = p; rp.xy *= gHR; rp.yz *= mat2(.825336, -.564642, .564642, .825336);
    float halo = sdTorus(rp, 2.3 + .15 * A_bass, .018);   // orbiting neon halo
    float heart = length(p) - (.3 + .2 * A_bass);
    gEm = min(heart, halo + .02);
    gMat = halo < j ? 1. : 5.;
    return min(j, halo);
}

// mushroom cell transform, shared by map and shading
vec3 mushQ(vec3 p, out float h, out float sc, out float bound){
    vec3 id = floor(p / 4.); vec3 q = mod(p, 4.) - 2.;
    h = hash31(id);
    bound = 2. - max(abs(q.x), max(abs(q.y), abs(q.z)));
    float h2 = fract(h * 13.7), h3 = fract(h * 71.3);
    q.y += sin(gT * 1.1 + h * 20.) * .25;
    q.xy *= rot((h2 - .5) * 1.4 + sin(gT * .7 + h * 9.) * .3);
    q.xz *= rot(h3 * TAU + gT * .4);
    sc = .75 + .4 * h2;
    return q / sc;
}
float mapMush(vec3 p){
    float h, sc, bound;
    vec3 q = mushQ(p, h, sc, bound);
    if (h < .22) { gEm = 1e3; gMat = 0.; return bound + .3; }
    float cap = max(sdEll(q - vec3(0, -.05, 0), vec3(1., .62, 1.)), -.05 - q.y);
    vec3 c = q; c.y -= clamp(c.y, -1.2, 0.);
    float stem = length(c) - (.16 - .05 * q.y + .03 * sin(q.y * 9. + gT * 3.));
    float d = min(cap, stem) * sc;
    gEm = cap * sc + .04; gMat = cap < stem ? 2. : 3.;
    return min(d, bound + .3);
}

float mapGyro(vec3 p){
    vec3 id = floor(p / 4.); vec3 q = mod(p, 4.) - 2.;
    float h = hash31(id), h2 = fract(h * 13.7), h3 = fract(h * 71.3);
    float bound = 2. - max(abs(q.x), max(abs(q.y), abs(q.z)));
    if (h < .2) { gEm = 1e3; gMat = 0.; return bound + .3; }
    q.xy *= rot(h * TAU); q.yz *= rot(h2 * TAU);
    vec3 a = q; a.xz *= rot(gT * (.7 + h));
    float r1 = sdTorus(a.xzy, 1.2, .07);
    vec3 b = a; b.xy *= rot(gT * (1.1 + h2));
    float r2 = sdTorus(b, .95, .06);
    vec3 c = b; c.yz *= rot(gT * (1.6 + h3));
    float r3 = sdTorus(c.xzy, .7, .055);
    float axle = length(vec3(c.x, max(abs(c.y) - .7, 0.), c.z)) - .03;
    float core = length(q) - (.22 + .12 * A_bass);
    float rings = min(min(r1, r2), min(r3, axle));
    gEm = core; gMat = core < rings ? 1. : 4.;
    return min(min(rings, core), bound + .3);
}

float map(vec3 p){
    if (gScene == 1) return mapJewel(p);
    vec3 w = warpP(p);
    if (gScene == 0) return mapLattice(w);
    if (gScene == 2) return mapMush(w);
    return mapGyro(w);
}

vec3 calcNormal(vec3 p, float t){
    vec2 e = vec2(.0012 * max(t, 1.), -.0012 * max(t, 1.));
    return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}

// ---------------- 2D layers ----------------
vec3 coreStar(vec2 d){
    float r = length(d), a = atan(d.y, d.x);
    float g = .006 / (r * r + .003);
    float rays = pow(abs(cos(a * 4. + gT * .6)), 60.) + .7 * pow(abs(cos(a * 7. - gT * .9)), 90.);
    rays *= exp(-r * 5.) * (.15 + .9 * A_bass);
    return vec3(1., .85, 1.) * g * .12 * (.6 + 1.6 * A_bass) + pal(A_hue + .75) * (g * .12 + rays * .7);
}

vec3 arcs(vec2 d){
    float r = length(d), a = atan(d.y, d.x);
    float z = log(r + 1e-3) * 3.2 - gT * .9;
    float id = floor(z), f = fract(z);
    float h = hash11(id * 7.3 + 1.7);
    float aa = fract(a / TAU + gT * (h - .5) * .5 + h);
    float gaps = smoothstep(.2, .23, fract(aa * (2. + floor(h * 4.))));
    float s = spec(fract(id * .137) * .9);
    float line = smoothstep(.03 + .12 * s, 0., abs(f - .5));
    float fade = smoothstep(.1, .3, r) * smoothstep(1.5, .8, r);
    return pal(id * .17 + A_hue) * line * gaps * fade * (.2 + 1.3 * s);
}

// neon tendrils writhing out of the core (the 288 filaments)
vec3 tendrils(vec2 d){
    float r = length(d), a = atan(d.y, d.x);
    float w = a * 9. / TAU + .35 * sin(r * 7. - gT * 2.3) + .15 * sin(r * 17. + gT * 3.1 + a * 2.) + gT * .05;
    float id = floor(w + .5);
    float f = abs(fract(w + .5) - .5) / (9. / TAU) * max(r, .05);
    float line = .0035 / (f + .0035) * smoothstep(.12, .3, r) * smoothstep(1.3, .5, r);
    float tip = smoothstep(.04, 0., abs(r - fract(gT * .4 + hash11(id)) * 1.2)) * line;
    return pal(id * .23 + A_hue + r) * (line * (.25 + .8 * A_high) + tip * 2.);
}

vec3 dust(vec2 d){
    vec3 c = vec3(0);
    for (int i = 0; i < 3; i++) {
        float fi = float(i);
        float z = fract(gT * .22 + fi / 3.);
        vec2 g = d * mix(22., 2., z) + fi * 17.;
        vec2 id = floor(g), f = fract(g) - .5;
        float h = hash21(id);
        vec2 o = (vec2(hash21(id + 3.1), hash21(id + 5.7)) - .5) * .6;
        float tw = .5 + .5 * sin(gT * 6. + h * 40.);
        c += pal(h + A_hue) * smoothstep(.07, 0., length(f - o)) * tw
           * smoothstep(0., .3, z) * smoothstep(1., .7, z) * step(.6, h) * (1. + 2. * A_high);
    }
    return c;
}

// chrysanthemum mandala with watching eyes (the DMT "breakthrough" layer)
vec3 mandala(vec2 uv, float seed){
    float r = length(uv), a = atan(uv.y, uv.x), lr = log(r + 1e-4);
    vec3 col = pal(A_hue + .6 + lr * .2) * .05;
    for (int L = 3; L >= 0; L--) {                       // back to front
        float fL = float(L);
        float n = 6. + fL * 4.;
        float dir = mod(fL, 2.) < .5 ? 1. : -1.;
        float z = lr * (1.3 + .25 * fL) - gT * (.3 + .08 * fL) + fL * .37 + seed;
        float rid = floor(z), ring = fract(z);
        float ang = a * n / TAU + dir * gT * (.05 + .03 * fL) + .5 * mod(rid, 2.) + seed * .1;
        float seg = fract(ang) - .5;
        vec2 pp = vec2(seg * 2.3, ring * 2. - 1.);
        float petal = length(pp * vec2(1., .85 + .35 * pp.y)) - .92;
        float aw = fwidth(petal) + .01;
        float fill = smoothstep(aw, -aw, petal);
        float edge = smoothstep(.07 + aw, 0., abs(petal + .03));
        vec3 pc = pal(rid * .13 + fL * .21 + A_hue + seg * .4);
        vec3 lc = pc * (.25 + .6 * ring * ring) + edge * pal(rid * .13 + .5 + A_hue) * 1.2;
        if (L == 1) {                                     // eyes in the petals
            vec2 e = pp / .62;
            float blink = smoothstep(.0, .08, abs(fract(gT * .13 + hash11(rid) ) - .5) - .02);
            float lid = abs(e.y) - .5 * (1. - e.x * e.x) * blink;
            vec2 look = .25 * vec2(sin(gT * .9 + rid), cos(gT * .7 + rid * 1.3));
            float iris = length(e - look * .5) - .36;
            float pupil = length(e - look * .5) - (.13 + .12 * A_beat);
            float inEye = smoothstep(.05, -.05, lid) * fill;
            vec3 ec = mix(vec3(1., .95, 1.), pal(A_hue + rid * .3 + length(e) * 1.5) * 1.4, smoothstep(.04, -.04, iris));
            ec = mix(ec, vec3(0), smoothstep(.04, -.04, pupil));
            ec += smoothstep(.06, 0., abs(lid)) * pal(A_hue + .2);
            lc = mix(lc, ec, inEye);
        }
        float lod = smoothstep(.02, .1, r * (1. + fL * .3));   // fade tiny centre detail
        col = mix(col, mix(pal(A_hue + fL * .2) * .3, lc, lod), fill * (.75 + .25 * fL / 3.));
        col += edge * (1. - fill) * pal(A_hue + rid * .1) * .4 * lod;
    }
    return col;
}

// ---------------- 3D render ----------------
vec3 render3D(vec2 uv, out vec2 coreC){
    vec3 ro, ta;
    float focal = 1.5 + A_beat * .18 - gW.z * .3 * sin(gT * 1.7);
    if (gScene == 1) {
        float a = gT * .22, rad = 5.2 - .7 * sin(gT * .3) - A_beat * .35;
        ro = vec3(cos(a) * rad, sin(gT * .21) * 1.6 + gW.w * sin(gT * .5), sin(a) * rad);
        ta = vec3(0);
        gCamZ = 0.;
    } else {
        gCamZ = gT * (gScene == 0 ? 1.7 : 1.3);
        ro = vec3(path(gCamZ), gCamZ);
        ta = vec3(path(gCamZ + 3.), gCamZ + 3.);
        vec2 orb = gW.w * vec2(cos(gT * .6), sin(gT * .47));
        ro.xy += orb * .5; ta.xy -= orb * .7;
    }
    vec3 fw = normalize(ta - ro), rt = normalize(cross(vec3(0, 1, 0), fw)), up = cross(fw, rt);
    vec3 rd = normalize(uv.x * rt + uv.y * up + focal * fw);

    vec3 cw = gScene == 1 ? vec3(0) : vec3(path(gCamZ + 40.), gCamZ + 40.);
    vec3 cv = cw - ro;
    coreC = vec2(dot(cv, rt), dot(cv, up)) * focal / max(dot(cv, fw), .1);

    float FAR = gScene == 1 ? 12. : 30.;
    float t = .05, glow = 0., hit = 0., mat = 0.;
#if QUALITY == 1
    const int STEPS = 96;
#else
    const int STEPS = 64;
#endif
    for (int i = 0; i < STEPS; i++) {
        vec3 p = ro + rd * t;
        float d = map(p);
        glow += exp(-max(gEm, 0.) * 6.);
        if (d < .0015 * t) { hit = 1.; mat = gMat; break; }
        t += d * .75;
        if (t > FAR) break;
    }
    glow /= float(STEPS);

    vec3 bg = pal(A_hue + .65 + length(uv) * .3) * .05 * (1. - .4 * length(uv)) + vec3(.012, 0., .03);
    vec3 col = bg;
    if (hit > .5) {
        vec3 p = ro + rd * t;
        float trapHit = 0.;
        if (mat == 5.) { map(p); trapHit = gTrap; }
        vec3 n = calcNormal(p, t);
        gTrap = trapHit;
        float ndv = max(dot(n, -rd), 0.);
        float fres = pow(1. - ndv, 4.);
        vec3 L = normalize(-fw + .4 * up + .2 * rt);
        vec3 R = reflect(rd, n);
        vec3 film = pal(ndv * 1.3 + A_hue + p.z * .03 + mat * .21);          // thin-film rainbow
        vec3 env = pal(R.y * .6 + atan(R.x, R.z) * .16 + A_hue + .5) * (.3 + .7 * smoothstep(-.2, .9, dot(R, fw)));
        float sp = max(dot(R, L), 0.); sp *= sp; sp *= sp; sp *= sp; sp *= sp; sp *= sp;
        float dif = max(dot(n, L), 0.);
        col = film * (.08 + .55 * dif) + env * (.25 + .75 * fres) + sp * 1.2;
        if (mat == 1.) col = pal(A_hue + .3 + p.z * .02) * (1.3 + A_beat) + .12;
        else if (mat == 2.) {                                                 // glowing mushroom cap + spots
            float h, sc, bd; vec3 q = mushQ(warpP(p), h, sc, bd);
            vec2 sph = vec2(atan(q.z, q.x) * 1.6, q.y * 6.);
            float spots = smoothstep(.32, .22, length(fract(sph) - .5));
            vec3 capc = pal(h * 3. + q.y * .9 + A_hue) * (.7 + .8 * A_mid);
            col = mix(col * .5 + capc, pal(h * 3. + A_hue + .5) * 1.8 + .3, spots * step(-.02, q.y));
        } else if (mat == 3.) col = col * .6 + pal(A_hue + .55) * .35;
        else if (mat == 4.) col += pal(A_hue + p.z * .05 + ndv) * (.2 + 1.1 * fres) * (.6 + .9 * A_high);   // neon-rimmed rings
        else if (mat == 5.) {                                                 // living jewel: energy bands flow through it
            float tr = gTrap;
            vec3 jc = pal(tr * 3. + A_hue + ndv * .5) * (.12 + .45 * dif) + env * (.15 + .6 * fres) + sp * .8;
            float band = smoothstep(.12, 0., abs(fract(tr * 7. - gT * .8) - .5) - .3);
            col = jc + pal(A_hue + .5 + tr) * band * (.3 + 1.1 * A_mid);
        }
        col = mix(col, bg, 1. - exp(-t * t * (gScene == 1 ? .004 : .0035)));
    }
    col += pal(A_hue + .3 + float(gScene) * .2) * glow * (1.5 + 3. * A_bass);
    return col;
}

void mainImage(out vec4 O, in vec2 F){
    readAudio();
    vec2 uv = (F - .5 * iResolution.xy) / iResolution.y;
    float sceneT = iTime / SCENE_SECONDS;
    gScene = int(mod(floor(sceneT), 5.));
    float lt = fract(sceneT) * SCENE_SECONDS;
    float fl = max(smoothstep(SCENE_SECONDS - 1.2, SCENE_SECONDS, lt), 1. - smoothstep(0., 1.2, lt));
    gT = A_at;
    gW = parallaxWeights(iTime);
    gJR1 = rot(.3 + .25 * sin(gT * .23)); gJR2 = rot(.2 + .2 * cos(gT * .19));
    gJS1 = rot(gT * .15); gJS2 = rot(gT * .09); gHR = rot(gT * .5);

    vec2 uvr = rot(A_rot) * uv;                           // slow ArthurTent rotation
    vec2 coreC = vec2(0);
    vec3 col = vec3(0);
    float R = 2.4 * pow(fl, 1.5);
    bool covered = gScene == 4 || R - .2 > 1.05;
    if (!covered) col = render3D(uvr, coreC);
    float m = gScene == 4 ? 1. : smoothstep(R, R - .2, length(uv));
    if (m > 0.) col = mix(col, mandala(uvr * (1. - .08 * A_beat), float(gScene) * 1.7), m);
    if (gScene != 4) col += pal(A_hue + .4) * smoothstep(.06, 0., abs(length(uv) - R + .1)) * fl * 2.;

    vec2 d = uvr - coreC;
    col += coreStar(d);
    col += arcs(d) * (gScene == 4 ? .5 : 1.);
    col += dust(d);
    if ((gScene == 1 || gScene == 3) && fl < .999) col += tendrils(d) * (1. - fl);
    col += pal(A_hue + .5) * A_beat * .05;

    col = 1. - exp(-col * 1.15);
    col = pow(col, vec3(1.15));                         // deeper blacks, punchier neon
    col *= 1. - .35 * dot(uv * .9, uv * .9);
    O = vec4(col, 1.);
}
