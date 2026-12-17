// https://www.shadertoy.com/view/s3ySzz
// ============================================================
//  Buffer A - audio analyser (ArthurTent / ShaderAmp style)
//  iChannel0 = Music / SoundCloud     iChannel1 = Buffer A (itself)
//  Adaptive: auto-gain per band + spectral-flux kick detector, so it works on
//  quiet ambient tracks and slammed psytrance alike.
//  Only a 64x2 corner does work:
//   (0,0) bass, mid, high (auto-gained 0..1), beat envelope
//   (1,0) amplified time, hue accumulator (jumps on kicks), rotation accumulator, last kick-band level
//   (2,0) palette index (steps on big kicks), seconds since palette switch, cooldown, kick armed flag
//   (3,0) bass lo/hi, mid lo/hi      (4,0) high lo/hi, typical flux, last flux z
//   row 1: 64-bin smoothed spectrum (fast attack, slow fall)
// ============================================================

float bins(int a, int b){                     // average FFT over bins a..b (512 bins, ~21.5 Hz each)
    float s = 0.;
    for (int i = a; i <= b; i++) s += texelFetch(iChannel0, ivec2(i, 0), 0).x;
    return s / float(b - a + 1);
}
float bandSparse(int a, int b){               // 8 taps across a wide band
    float s = 0.;
    for (int i = 0; i < 8; i++) s += texelFetch(iChannel0, ivec2(a + (b - a) * i / 7, 0), 0).x;
    return s * .125;
}
vec2 agc(vec2 lh, float raw, float dt){       // lo snaps down / hi snaps up, both relax toward signal
    float r = 1. - exp(-dt * .35);
    lh.x = raw < lh.x ? raw : mix(lh.x, raw, r);
    lh.y = raw > lh.y ? raw : mix(lh.y, raw, r);
    return lh;
}

void mainImage(out vec4 O, in vec2 F){
    ivec2 ip = ivec2(F);
    if (ip.y > 1 || ip.x > 63) { O = vec4(0); return; }
    bool init = iFrame < 2;
    float dt = clamp(iTimeDelta, 0., .1);
    vec4 prev = texelFetch(iChannel1, ip, 0);

    if (ip.y == 1) {                          // spectrum row, log-ish bin spacing
        float x = (float(ip.x) + .5) / 64.;
        float s = texture(iChannel0, vec2(pow(x, 1.7) * .85 + .003, .25)).x;
        float v = s > prev.x ? mix(prev.x, s, .65) : max(s, prev.x - dt * 1.3);
        O = vec4(init ? 0. : v);
        return;
    }
    if (ip.x > 4) { O = vec4(0); return; }

    vec4 s0 = texelFetch(iChannel1, ivec2(0, 0), 0);
    vec4 s1 = texelFetch(iChannel1, ivec2(1, 0), 0);
    vec4 s2 = texelFetch(iChannel1, ivec2(2, 0), 0);
    vec4 s3 = texelFetch(iChannel1, ivec2(3, 0), 0);
    vec4 s4 = texelFetch(iChannel1, ivec2(4, 0), 0);

    float kRaw = bins(2, 6);                  // ~45-140 Hz: the kick drum
    float bRaw = bins(1, 12);
    float mRaw = bandSparse(40, 180);
    float hRaw = bandSparse(220, 440);
    if (init) {
        s0 = vec4(0); s1 = vec4(0., 0., 0., kRaw); s2 = vec4(0., 0., 0., 1.);
        s3 = vec4(bRaw, bRaw + .1, mRaw, mRaw + .1); s4 = vec4(hRaw, hRaw + .1, .02, 0.);
    }

    vec2 bl = agc(s3.xy, bRaw, dt), ml = agc(s3.zw, mRaw, dt), hl = agc(s4.xy, hRaw, dt);
    float bv = clamp((bRaw - bl.x) / max(bl.y - bl.x, .06), 0., 1.);
    float mv = clamp((mRaw - ml.x) / max(ml.y - ml.x, .06), 0., 1.);
    float hv = clamp((hRaw - hl.x) / max(hl.y - hl.x, .06), 0., 1.);
    float k = 1. - exp(-dt * 16.);
    float sb = mix(s0.x, bv, k), sm = mix(s0.y, mv, k), sh = mix(s0.z, hv, k);

    // spectral-flux kick detector: frame-to-frame rise of the kick band, as a z-score
    float flux = kRaw - s1.w;                                  // s1.w = last frame's kick band
    float fDev = mix(s4.z, abs(flux), 1. - exp(-dt * 1.2));    // typical |flux|
    float z = flux / (fDev + .002);
    bool kick = s2.w > .5 && z > BEAT_Z && kRaw > s3.x;        // must also sit above the bass floor
    float armed = kick ? 0. : (z < 0. ? 1. : s2.w);
    float kAvg = kRaw, kDev = fDev;
    float beat = max(s0.w * exp(-dt * 5.), kick ? 1. : 0.);

    float energy = sb * .6 + sm * .4;
    float amp  = s1.x + dt * (.55 + 1.3 * energy * energy + 1.1 * beat);   // iAmplifiedTime
    float hue  = s1.y + (kick ? .11 : 0.) + dt * .012;                      // hue jump on every kick
    float rt   = s1.z + dt * (.05 + .2 * energy);                           // slow rotation, nudged

    // palette switch on BIG kicks (or on the next kick once a palette has been held too long)
    bool drop = kick && s2.z <= 0. && (z > DROP_Z || s2.y > PAL_MAX_HOLD);
    float pal  = s2.x + (drop ? 1. : 0.);
    float palF = drop ? 0. : s2.y + dt;
    float cool = drop ? PAL_COOLDOWN : max(s2.z - dt, 0.);

    if (ip.x == 0) O = vec4(sb, sm, sh, beat);
    else if (ip.x == 1) O = vec4(amp, hue, rt, kAvg);
    else if (ip.x == 2) O = vec4(pal, palF, cool, armed);
    else if (ip.x == 3) O = vec4(bl, ml);
    else O = vec4(hl, kDev, z);
}
