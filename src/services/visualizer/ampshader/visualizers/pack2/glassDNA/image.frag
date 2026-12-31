// https://www.shadertoy.com/view/N3yGWc
// Glass DNA viusalizer ©2026 Orblivius [ kilja ]

float _v9_getDuneLayer(vec2 uv, float speed, float scale, float heightOffset) {
    float x = uv.x * scale + _v9_TIME * speed * SD_DUNE_SCROLL;
    float y = sin(x) * 0.15;
    y += sin(x * 0.43 + 2.0) * 0.25;
    y += sin(x * 1.7 + 1.0) * 0.05;
    y += heightOffset;
    float edge = 2.0 / iResolution.y;
    return smoothstep(y + edge, y - edge, uv.y);
}
float _v9_linearstep(float a, float b, float x) {
    return clamp((b - x) / (b - a), 0.0, 1.0);
}

vec3 _v9_ballTint(float lineIndex, float strand) {
    float h = fract(lineIndex * 0.1137 + (strand * 0.5 + 0.5) * 0.37);
    return 0.5 + 0.5 * cos(6.2831853 * (vec3(1.0, 0.85, 0.70) * h + vec3(0.00, 0.33, 0.67)));
}

vec3 _v9_shadeBall(vec2 d, float size) {
    float r2 = clamp(dot(d, d) / max(size * size, 1e-6), 0.0, 1.0);
    float nz = sqrt(max(1.0 - r2, 0.0));
    vec3  n  = normalize(vec3(d / max(size, 1e-6), nz));
    vec3  l  = DNA_LIGHT;
    float ndl  = max(dot(n, l), 0.0);
    float spec = pow(max(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0), 36.0);
    float rim  = pow(1.0 - nz, 2.5);
    return vec3(DNA_AMB + (1.0 - DNA_AMB) * ndl, spec * DNA_SPEC, rim * DNA_RIM);
}

struct DnaBall { float a; float key; float dif; float spc; float fres; float dep; float rad; vec2 nxy; };

DnaBall _v9_circle(vec2 uv, float pixelSize, float sinDna, float cosDna, float _sign, float audioReact) {
    float height = _sign * sinDna;
    float depth = abs((_sign * 0.5 + 0.5) - (cosDna * 0.25 + 0.5));

    float rawSize = DNA_SIZE_BASE + depth * DNA_PERSP + (audioReact * 0.40);
    float size = min(rawSize, 0.48);
    vec2  d = uv - vec2(0.5, height);
    float alpha = 1.0 - smoothstep(size - pixelSize, size + pixelSize, length(d));
    float r2 = clamp(dot(d, d) / max(size * size, 1e-6), 0.0, 1.0);
    float nz = sqrt(max(1.0 - r2, 0.0));
    vec3  sh = _v9_shadeBall(d, size);
    DnaBall b;
    b.a    = alpha;
    b.key  = depth * _v9_COLOR_DIFFERENCE + (1.0 - _v9_COLOR_DIFFERENCE);
    b.dep  = clamp(depth, 0.0, 1.0);
    b.rad  = size;
    b.dif  = sh.x;
    b.spc  = sh.y + sh.z;
    b.fres = pow(1.0 - nz, 3.0);
    b.nxy  = d / max(size, 1e-6);
    return b;
}

const vec3 _V9_CA[19] = vec3[19](
    vec3(0.0),
    vec3(0.444444, 0.000000, 0.333333),
    vec3(1.666667, 0.000000, 0.111111),
    vec3(1.000000, 0.000000, 0.000000),
    vec3(3.883333, 0.133333, 0.000000),
    vec3(0.655556, 0.266667, 0.000000),
    vec3(1.633333, 0.800000, 0.000000),
    vec3(2.033333, 0.533333, 0.000000),
    vec3(1.194444, 0.666667, 0.000000),
    vec3(1.300000, 0.800000, 0.000000),
    vec3(0.866667, 0.866667, 0.000000),
    vec3(0.433333, 0.933333, 0.000000),
    vec3(0.000000, 1.000000, 0.000000),
    vec3(0.000000, 0.400000, 0.166667),
    vec3(0.000000, 0.200000, 0.666667),
    vec3(0.000000, 0.000000, 1.000000),
    vec3(0.250000, 0.000000, 0.833333),
    vec3(0.333333, 0.000000, 0.666667),
    vec3(0.600000, 0.000000, 0.500000)
);
vec4 _v9_dnaN(vec2 i, float dz) {
    vec4 o = vec4(0.0);
    vec2 uv = (i - 0.5 * iResolution.xy) / iResolution.y;
    float time = iTime;
    int c = 0;
    for (float z = 0.0; z < 20.0; z += dz) {
        c += 1;
        vec4 color = vec4(_V9_CA[(c % 18) + 1], 0.0);
        float depth = mod(z - time * 4.0, 20.0) + 0.1;
        float twist = depth * 1.2 + time * 0.8;
        vec2  proj1 = vec2(cos(twist), sin(twist)) / depth;
        float audio = _v9_aud(depth * 0.02, 0.0) * 0.5 + 0.5;
        float fade = smoothstep(20.0, 2.0, depth);
        float pointSize = 0.008 * audio * fade / depth;
        vec2 d1 = uv - proj1, d2 = uv + proj1;
        o += color * pointSize * inversesqrt(dot(d1, d1));
        o += color * pointSize * inversesqrt(dot(d2, d2));
        if (mod(z, 1.0) < dz) {
            vec2  h  = proj1 * 0.5;
            vec2  e1 = uv - h, e2 = uv + h;
            float ps = pointSize * 0.5;
            o += color * ps * inversesqrt(dot(e1, e1));
            o += color * ps * inversesqrt(dot(e2, e2));
            o += color * ps * inversesqrt(dot(uv, uv));
        }
    }
    o += vec4(0.0, 0.0, 0.05, 1.0);
    return o;
}
vec4 _v9_dna(vec2 i) { return _v9_dnaN(i, 0.2); }

vec3 _v9_skyDunes(vec2 bgUV, float screenY) {
    vec3 c = mix(vec3(1.0, 0.6, 0.3), vec3(0.8, 0.3, 0.2), screenY);
    c = mix(c, vec3(0.90, 0.45, 0.20), _v9_getDuneLayer(bgUV, 0.10, 1.5, -0.10));
    c = mix(c, vec3(0.75, 0.25, 0.15), _v9_getDuneLayer(bgUV, 0.25, 2.2, -0.25));
    c = mix(c, vec3(0.45, 0.10, 0.10), _v9_getDuneLayer(bgUV, 0.45, 1.8, -0.40));
    return c;
}

vec3 _v9_hue(vec3 col, float a) {
    vec3 m = vec3(cos(a), -sin(a) * 0.57735, 0.0);
    m = vec3(m.xy, -m.y) + (1.0 - m.x) * 0.33333;
    vec3 r = max(vec3(0.0), mat3(m, m.zxy, m.yzx) * col);

    float l0 = dot(col, vec3(0.2126, 0.7152, 0.0722));
    float l1 = dot(r,   vec3(0.2126, 0.7152, 0.0722));

    return r * clamp(l0 / max(l1, 1e-3), 0.5, 2.0);
}

vec3 _v9_compose(vec3 sky, vec3 tunnel) {
    return tanh(sky * tunnel * 2. * sqrt(max(tunnel, vec3(0.0))));
}

vec3 _v9_glass(vec2 nxy, float fres, float dif, float spc, vec3 bodyCol,
               vec2 bgUV, float screenY, vec3 tunnel, vec3 under) {

    vec2 off  = nxy * DNA_REFRACT;
    vec2 suv  = (bgUV + off) * DNA_MAGNIFY;

    float sY = clamp(0.5 + suv.y * DNA_SKY_K, 0.0, 1.0);

    vec3 behind = _v9_skyDunes(suv, sY) + tunnel * DNA_GLOW_ADD;
    behind = mix(behind, under, DNA_STACK);

    vec2  cuv  = suv * DNA_CAUS_F + nxy * (DNA_CAUS_F * DNA_CAUS_W * DNA_REFRACT);
    float caus = sin(cuv.x + _v9_TIME * 0.6) * sin(cuv.y * 1.3 - _v9_TIME * 0.4);
    behind += vec3(0.88, 0.94, 1.0) * (caus * caus) * DNA_CAUS;

    {
        vec3  nv  = normalize(vec3(nxy, sqrt(max(1.0 - dot(nxy, nxy), 0.0))));
        vec3  rv  = reflect(vec3(0.0, 0.0, -1.0), nv);
        vec2  ruv = rv.xy / (1.0 + abs(rv.z)) * DNA_ENV_K;
        vec3  env = _v9_skyDunes(ruv, clamp(0.5 + ruv.y, 0.0, 1.0)) + tunnel * DNA_GLOW_ADD;
        behind = mix(behind, env, DNA_ENV * mix(1.0 - DNA_ENV_FRES, 1.0, fres));
    }

    float thick = sqrt(max(1.0 - dot(nxy, nxy), 0.0));
    behind *= exp(-(1.0 - bodyCol) * (DNA_ABSORB * thick));
    vec3 tint   = mix(vec3(1.0), bodyCol, DNA_TINT);
    float op    = clamp(DNA_OPACITY + fres * DNA_OPACITY_F, 0.0, 1.0);
    vec3 outCol = mix(behind * tint, bodyCol * dif, op) + vec3(spc) + bodyCol * fres * DNA_EDGE;

    float pr2  = clamp(dot(nxy, nxy), 0.0, 1.0);
    vec3  pn   = normalize(vec3(nxy, sqrt(max(1.0 - pr2, 0.0))));
    float pdif = max(dot(pn, DNA_LIGHT), 0.0);
    float pspc = pow(max(dot(reflect(-DNA_LIGHT, pn), vec3(0.0, 0.0, 1.0)), 0.0), DNA_PHONG_KS);
    outCol += DNA_PHONG * (bodyCol * pdif * DNA_PHONG_KD + vec3(pspc) * DNA_PHONG_KR);

    float rr = clamp(length(nxy), 0.0, 1.0);
    outCol += vec3(1.0, 0.93, 0.85) * DNA_TIR
            * smoothstep(DNA_TIR_A, DNA_TIR_B, rr) * smoothstep(1.0, DNA_TIR_B + 0.015, rr);

    float gl = dot(outCol, vec3(0.2126, 0.7152, 0.0722));
    outCol = max(vec3(0.0), gl + (outCol - gl) * DNA_SAT);
    return outCol;
}






















float sdSphere(vec3 p, float r) { return length(p) - r; }
float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
    vec3 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h) - r;
}
float sdSmin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}


float gSdHue;
float sdHueAngle() {
#if SD_HUE_CYCLE
    return _v9_TIME * SD_HUE_RATE;
#else
    return (SD_HUE_ARC > 0.0) ? sin(_v9_TIME * SD_HUE_RATE) * SD_HUE_ARC
                              : _v9_TIME * SD_HUE_RATE;
#endif
}

vec3 sdBaseColour(float cell, float strand) {
    float b = mod(abs(cell), 4.0);
    vec3 c0, c1;
    if      (b < 0.5) { c0 = vec3(0.22,0.86,0.38); c1 = vec3(0.98,0.32,0.72); }
    else if (b < 1.5) { c0 = vec3(1.00,0.72,0.08); c1 = vec3(0.28,0.56,1.00); }
    else if (b < 2.5) { c0 = vec3(0.98,0.28,0.24); c1 = vec3(0.18,0.88,0.90); }
    else              { c0 = vec3(0.62,0.35,1.00); c1 = vec3(0.74,0.95,0.22); }

    return _v9_hue((strand > 0.0) ? c0 : c1, gSdHue);
}

vec4  gSdBands;
float gSdAxis;

float gSdPhase;
float gSdWaveC;
float gSdWavePh;
float gSdWaveA;
float gSdVibPh;
float gSdCompC;
float gSdCompA;
float gSdBarPh;
float gSdBeats;
float gSdShift;
float gSdMarch;
float gSdTwistC;

void sdLoadFrame() {

    gSdBands = texelFetch(iChannel0, ivec2(2, 1), 0) * SD_BAND_TRIM * 2.0;
    gSdBands = clamp(pow(smoothstep(vec4(SD_BAND_LO), vec4(SD_BAND_HI), gSdBands), vec4(SD_BAND_P)),
                     vec4(0.0), vec4(1.0));
    gSdHue   = sdHueAngle();

    {
    #if SD_BEATS_FROM_BPM
        float _bn = iTime * clamp(iBPM, 40.0, 220.0) / 60.0;
    #else
        float _bn = iBeatNum;
    #endif
        gSdBeats  = mod(_bn, SD_MARCH_WRAP);
        gSdBarPh  = mod(_bn, DNA_BG_BEATS) / DNA_BG_BEATS;
        gSdTwistC = mod(floor(_bn / SD_MARCH_WRAP) * SD_MARCH_WRAP * SD_BEAT_SHIFT * SD_TWIST, 6.28318530718);
    }
    {
        gSdMarch = (floor(gSdBeats) + 1.0 - pow(1.0 - fract(gSdBeats), SD_BEAT_JERK)) * SD_BEAT_SHIFT;
        gSdShift = gSdMarch * SD_PITCH;
        gSdPhase = _v9_TIME * SD_SPIN + gSdAxis + gSdMarch * SD_BEAT_STEP + gSdTwistC;

    }
    gSdWaveC = gSdMarch + sin(_v9_TIME * SD_W_RATE) * SD_W_SPAN;

    gSdWavePh = _v9_TIME * SD_W_FREQ;
    gSdWaveA  = SD_W_AMT * (1.0 + SD_W_BASS * gSdBands.x);
    gSdVibPh  = _v9_TIME * SD_VIB_RATE;


    {
        float _bar = floor(iBeatNum / DNA_BG_BEATS);
        float _inb = mod(iBeat, DNA_BG_BEATS);
#if SD_C_RANDOM
        float _h   = fract(sin(_bar * 12.9898) * 43758.5453);
        float _per = (_h < 0.3333) ? 1.0 : ((_h < 0.6667) ? 2.0 : 4.0);
#else
        float _per = SD_C_BEATS;
#endif
        gSdCompC = gSdMarch + fract(_inb / _per + SD_C_PHASE) * SD_C_SPAN - SD_C_SPAN * 0.5;
    }
    gSdCompA  = SD_C_AMT * (1.0 + SD_C_BASS * gSdBands.x);
}

float sdCellY(float cell) {
    float dc = cell - gSdCompC;
    return cell * SD_PITCH - gSdCompA * dc / (1.0 + dc * dc * SD_C_INVW2);
}
float sdBand(float cell) {
    float b = mod(abs(cell), 4.0);
    return (b < 0.5) ? gSdBands.x : (b < 1.5) ? gSdBands.y : (b < 2.5) ? gSdBands.z : gSdBands.w;
}

float sdHalfLen(float cell, float lvl, float wSin, float vSin) {
    float dc   = cell - gSdWaveC;
    float bump = 1.0 / (1.0 + dc * dc * SD_W_INVW2);
    return SD_HELIXR + SD_HELIXA * lvl
         + vSin * lvl * SD_VIB_AMT
         + wSin * bump * gSdWaveA;
}

float gSdCell;
float gSdSide;
float gSdRungT;
float gSdLvl;

float sdMap(vec3 p) {

    float dr = length(p.xz) - SD_RMAX;
    if (dr > SD_BOUND_SKIP) return dr;

    p.y += gSdShift;

    float cell = floor(p.y / SD_PITCH + 0.5) - 1.0;

    float a = cell * SD_TWIST + gSdPhase;
    vec2  A = vec2(cos(a), sin(a));
    float w = (cell - gSdWaveC) * SD_W_K - gSdWavePh;
    vec2  W = vec2(cos(w), sin(w));
    float v = cell * SD_VIB_K + gSdVibPh;
    vec2  V = vec2(cos(v), sin(v));

    float lvl = sdBand(cell);
    float hr  = sdHalfLen(cell, lvl, W.y, V.y);
    vec3  off = vec3(A.x, 0.0, A.y) * hr;
    vec3  ctr = vec3(0.0, sdCellY(cell), 0.0);
    vec3  s1  = ctr + off;
    vec3  s2  = ctr - off;
    float r   = SD_BALL + SD_BALLA * lvl;

    float d = 1e9;
    for (int i = 0; i < SD_CELLS; i++) {

        A = vec2(A.x * SD_TWIST_C - A.y * SD_TWIST_S, A.x * SD_TWIST_S + A.y * SD_TWIST_C);
        W = vec2(W.x * SD_W_K_C   - W.y * SD_W_K_S,   W.x * SD_W_K_S   + W.y * SD_W_K_C);
        V = vec2(V.x * SD_VIB_K_C - V.y * SD_VIB_K_S, V.x * SD_VIB_K_S + V.y * SD_VIB_K_C);

        float ncell = cell + 1.0;

        float nlvl  = sdBand(ncell);
        float nhr   = sdHalfLen(ncell, nlvl, W.y, V.y);
        vec3  noff  = vec3(A.x, 0.0, A.y) * nhr;
        vec3  nctr  = vec3(0.0, sdCellY(ncell), 0.0);
        vec3  n1    = nctr + noff;
        vec3  n2    = nctr - noff;

        float d1 = sdSphere(p - s1, r);
        float d2 = sdSphere(p - s2, r);
        float dc = sdCapsule(p, s1, s2, SD_STEM);
        float b1 = sdCapsule(p, s1, n1, SD_BACK);
        float b2 = sdCapsule(p, s2, n2, SD_BACK);

        float pair = sdSmin(min(sdSmin(d1, b1, SD_FILLET), sdSmin(d2, b2, SD_FILLET)), dc, SD_FILLET);
        if (pair < d) {
            d = pair;
            gSdCell  = cell;
            gSdLvl   = lvl;
            gSdSide  = (d1 < d2) ? 1.0 : -1.0;
            gSdRungT = -1.0;
            if (dc < min(d1, d2)) {
                vec3 ba  = s2 - s1;
                gSdRungT = clamp(dot(p - s1, ba) / dot(ba, ba), 0.0, 1.0);
            }
        }

        cell = ncell; lvl = nlvl; s1 = n1; s2 = n2;
        r    = SD_BALL + SD_BALLA * nlvl;
    }
    return d;
}

vec3 sdResolveMat() {
    vec3 cA = sdBaseColour(gSdCell,  1.0);
    vec3 cB = sdBaseColour(gSdCell, -1.0);
    if (gSdRungT >= 0.0) return mix(cA, cB, smoothstep(0.35, 0.65, gSdRungT));
    return (gSdSide > 0.0) ? cA : cB;
}

vec3 sdNormal(vec3 p) {
    const vec2 k = vec2(1.0, -1.0);
    const float h = 0.0016;
    return normalize(k.xyy * sdMap(p + k.xyy * h) + k.yyx * sdMap(p + k.yyx * h)
                   + k.yxy * sdMap(p + k.yxy * h) + k.xxx * sdMap(p + k.xxx * h));
}

float sdMarchShort(vec3 ro, vec3 rd, out bool hit) {
    float t = 0.05; hit = false;
    for (int i = 0; i < 26; i++) {
        float dd = sdMap(ro + rd * t);
        if (dd < 0.0015 * t) { hit = true; break; }
        t += dd * 0.95;
        if (t > 7.0) break;
    }
    return t;
}

float sdMarch(vec3 ro, vec3 rd, out bool hit) {
    float t = 0.05; hit = false;
    for (int i = 0; i < SD_STEPS; i++) {
        float dd = sdMap(ro + rd * t);
        if (dd < 0.0009 * t) { hit = true; break; }
        t += dd * 0.85;
        if (t > SD_MAXD) break;
    }
    return t;
}

float sdMarchInside(vec3 ro, vec3 rd, out float thick) {
    float t = 0.015;
    for (int i = 0; i < 40; i++) {
        float dd = -sdMap(ro + rd * t);
        if (dd < 0.0013) break;
        t += max(dd * 0.9, 0.008);
        if (t > 4.0) break;
    }
    thick = t;
    return t;
}

float dnaBgHue() {
    return texelFetch(iChannel0, ivec2(SD_HUE_X, 0), 0).r;
}
vec3 sdBackdropAt(vec2 uvScreen, vec4 tun) {
    vec3 c = _v9_compose(_v9_skyDunes(uvScreen, clamp(0.5 + uvScreen.y, 0.0, 1.0)), tun.rgb);
    return _v9_hue(c, dnaBgHue());
}


vec3 sdBackdropRefr(vec2 uvScreen, vec4 tunHere) {
#if SD_REFR_TUN
    vec2 fc = uvScreen * iResolution.y + 0.5 * iResolution.xy;
    return sdBackdropAt(uvScreen, _v9_dnaN(fc, SD_REFR_DZ));
#else
    return sdBackdropAt(uvScreen, tunHere);
#endif
}

vec2 sdDirToUV(vec3 dir, vec3 rt, vec3 upv, vec3 fw) {
    float zc = dot(dir, fw);
    if (zc < 0.08) zc = 0.08;
    vec2 sc = vec2(dot(dir, rt), dot(dir, upv)) * (SD_FOV / zc);
    return (sc - iOrigin / iResolution.y) * 0.5;
}

vec3 _VizScene(vec2 fragCoord) {
    vec2 screenUV = fragCoord.xy / iResolution.xy;
    vec2 bgUV = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;

    vec2  mN   = (iResolution.x > 0.5 && iResolution.y > 0.5) ? (iMouse.xy / iResolution.xy - 0.5) : vec2(0.0);
    float dSpin = (mN.x * 6.2831853 + uSceneRot.y + gAutorotate) * DNA_MOUSE;
    float dTilt = (mN.y * DNA_TILT + uSceneRot.x) * DNA_MOUSE;

    float ct = cos(dTilt), st = sin(dTilt);
    vec2 dnaUV = (mat2(ct, -st, st, ct) * bgUV) * 2.0;
    vec4 dnaTunnel = _v9_dna(fragCoord);
    vec3 bgFinal = _v9_compose(_v9_skyDunes(bgUV, screenUV.y), dnaTunnel.rgb);
    bgFinal = _v9_hue(bgFinal, dnaBgHue());

    float zoom = (iScale > 0.001) ? iScale : 1.0;

    gSdAxis = gAutorotate;

    vec4  camSt = texelFetch(iChannel0, ivec2(SD_CAM_X, 0), 0);
    float rollZ = camSt.r * DNA_MOUSE + uSceneRot.y + uSceneRoll + SD_ROLL0;
    float orbX  = camSt.g * DNA_MOUSE + uSceneRot.x;

    float cz = cos(rollZ), sz = sin(rollZ), cx = cos(orbX), sx = sin(orbX);
    mat3  Rx  = mat3(1.0, 0.0, 0.0,   0.0,  cx,  sx,   0.0, -sx,  cx);
    mat3  Rz  = mat3( cz,  sz, 0.0,   -sz,  cz, 0.0,   0.0, 0.0, 1.0);
    mat3  Rot = Rz * Rx;
    vec3  ro  = Rot * vec3(0.0, 0.0, SD_DIST * zoom);
    vec3  upW = Rot * vec3(0.0, 1.0, 0.0);
    vec3  ta   = vec3(0.0, 0.0, 0.0);
    vec3  fw   = normalize(ta - ro);
    vec3  rt   = normalize(cross(upW, fw));
    vec3  upv  = cross(fw, rt);

    {   float rz = _v9_TIME * SD_ROLL + uSceneRoll;
        float cz = cos(rz), sz = sin(rz);
        vec3  r2 = rt * cz + upv * sz;
        upv      = upv * cz - rt * sz;
        rt       = r2;
    }
    vec2  sc   = bgUV * 2.0 + iOrigin / iResolution.y;
    vec3  rd   = normalize(sc.x * rt + sc.y * upv + SD_FOV * fw);

    sdLoadFrame();
    vec3 finalColor = bgFinal;
    bool hit; float t = sdMarch(ro, rd, hit);
    if (hit) {
        vec3  p   = ro + rd * t;

        vec3  mat = sdResolveMat();
        float lvl = gSdLvl;
        vec3  n   = sdNormal(p);
        float fres = pow(clamp(1.0 + dot(rd, n), 0.0, 1.0), 3.0);

        vec3 rr = refract(rd, n, SD_IOR);
        if (dot(rr, rr) < 0.001) rr = reflect(rd, n);
        vec3  behind; float thick = 0.0;
        {
            vec3  pin = p - n * 0.004;
            float tin = sdMarchInside(pin, rr, thick);
            vec3  pex = pin + rr * tin;
            vec3  nex = -sdNormal(pex);
            vec3  rex = refract(rr, nex, 1.0 / SD_IOR);
            if (dot(rex, rex) < 0.001) rex = reflect(rr, nex);

            bool  hb; float tb = sdMarchShort(pex + rex * 0.01, rex, hb);
            vec3  matBehind = sdResolveMat();

            vec3 envExit = sdBackdropRefr(sdDirToUV(rex, rt, upv, fw), dnaTunnel);
            behind = hb ? (matBehind * 0.55 + envExit * 0.3) : envExit;
        }

        behind *= exp(-(1.0 - mat) * SD_ABSORB * clamp(thick, 0.0, 1.6));

        vec3  refl = sdBackdropAt(sdDirToUV(reflect(rd, n), rt, upv, fw), dnaTunnel);
        vec3  Ldir = normalize(vec3(-0.4, 0.8, 0.5));
        float spec = pow(max(dot(reflect(-Ldir, n), -rd), 0.0), 90.0);

        vec3 glass = mix(behind, refl, 0.10 + 0.42 * fres);
        glass += vec3(1.0, 0.96, 0.9) * spec * 0.9;
        glass += mat * lvl * SD_GLOW;
        glass = mix(glass, bgFinal, 1.0 - exp(-t * 0.018));
        finalColor = glass;
    }

    return finalColor;
}

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    fragColor = vec4(_VizScene(fragCoord), 1.0);

}