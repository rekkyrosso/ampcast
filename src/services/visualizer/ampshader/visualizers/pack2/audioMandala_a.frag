// https://www.shadertoy.com/view/7cXyD2
// ============================================================================
//  PRISM FLAME REACTOR v2  ::  Buffer A  (adaptive audio analyser + band scopes + loudness)
//  iChannel0 = Music (Shadertoy track / SoundCloud, or the offline renderer's "pro" audio)
//  iChannel1 = Buffer A (itself)
//  Rows used: 0 levels/stats/loudness, 1 spectrum, 2 waveform, 3..3+NB-1 band scopes,
//  3+NB band levels. Every other pixel returns at once.
// ============================================================================

#define KICK_Z 1.2        // kick = bass this many deviations above its running mean (lower = more kicks)
#define STAT_RATE 0.6     // how fast the running stats adapt (per second)

// row centres of the music texture work for Shadertoy's 512x2 and the 512x(3+NB) pro texture
float rowY(float r){ return (r + 0.5)/max(iChannelResolution[0].y, 2.); }

float band(float a, float b){
    float s = 0.;
    float y = rowY(0.);
    for(int i=0; i<8; i++){
        float x = mix(a, b, (float(i) + 0.5)/8.);
        s += texture(iChannel0, vec2(x, y)).r;
    }
    return s/8.;
}
float fftAtHz(float hz){
    return texture(iChannel0, vec2(hz/(iSampleRate*0.5), rowY(0.))).r;
}
float bandFc(int b){ return 30.*pow(400., float(b)/float(NB - 1)); }   // 30 Hz .. 12 kHz

void mainImage(out vec4 o, in vec2 fc){
    ivec2 ip = ivec2(fc);
    float dt = clamp(iTimeDelta, 0.001, 0.1);

    // ---------------- band scopes
    if(ip.y >= 3 && ip.y < 3 + NB){
        if(ip.x > 511){ o = vec4(0.); return; }
        int b = ip.y - 3;
#if SCOPE_SOURCE
        float v = texelFetch(iChannel0, ivec2(ip.x, 2 + b), 0).r;
#else
        // Shadertoy fallback: a carrier with the band's cycle count, amplitude = band FFT energy
        float fb = float(b)/float(NB - 1);
        float m = clamp((fftAtHz(bandFc(b)) - 0.25)/0.6, 0., 1.);
        float u = float(ip.x)/511.;
        float cyc = 3. + 9.*fb;
        float v = m*1.4*sin(u*TAU*cyc + iTime*(2. + 9.*fb))*(0.75 + 0.25*sin(u*TAU + iTime*0.7));
#endif
        o = vec4(v, 0., 0., 1.); return;
    }
    if(ip.y == 3 + NB){
        if(ip.x >= NB){ o = vec4(0.); return; }
#if SCOPE_SOURCE
        float lv = texelFetch(iChannel0, ivec2(ip.x, 2 + NB), 0).r;
        lv = clamp(lv/1.6, 0., 1.5);
#else
        float lv = clamp((fftAtHz(bandFc(ip.x)) - 0.25)/0.6, 0., 1.);
#endif
        float prv = iFrame < 2 ? lv : texelFetch(iChannel1, ip, 0).x;
        float k = lv > prv ? 1. - exp(-dt*30.) : 1. - exp(-dt*5.);
        o = vec4(mix(prv, lv, k), 0., 0., 1.); return;
    }
    // ---------------- waveform
    if(ip.y == 2){
        if(ip.x > 511){ o = vec4(0.); return; }
#if SCOPE_SOURCE
        float w = texelFetch(iChannel0, ivec2(ip.x, 3 + NB), 0).r;          // triggered, low-passed scope row
#else
        float w = texture(iChannel0, vec2((float(ip.x) + 0.5)/512., rowY(1.))).r*2. - 1.;
#endif
        o = vec4(w, 0., 0., 1.); return;
    }
    // ---------------- spectrum
    if(ip.y == 1){
        if(ip.x > 63){ o = vec4(0.); return; }
        float x0 = pow((float(ip.x))/64., 1.7)*0.85 + 0.004;
        float x1 = pow((float(ip.x) + 1.)/64., 1.7)*0.85 + 0.004;
        float v = 0.;
        for(int i=0; i<4; i++) v += texture(iChannel0, vec2(mix(x0, x1, (float(i) + .5)/4.), rowY(0.))).r;
        v *= 0.25;
        v = clamp((v - 0.25)/0.65, 0., 1.);
        float prv = iFrame < 2 ? v : texelFetch(iChannel1, ip, 0).x;
        float k = v > prv ? 1. - exp(-dt*25.) : 1. - exp(-dt*4.);
        o = vec4(mix(prv, v, k), 0., 0., 1.); return;
    }
    if(ip.y > 0 || ip.x > 4){ o = vec4(0.); return; }

    // ---------------- row 0: levels, kicks, stats, loudness
    vec4 p0 = texelFetch(iChannel1, ivec2(0,0), 0);
    vec4 p1 = texelFetch(iChannel1, ivec2(1,0), 0);
    vec4 p2 = texelFetch(iChannel1, ivec2(2,0), 0);
    vec4 p3 = texelFetch(iChannel1, ivec2(3,0), 0);
    vec4 p4 = texelFetch(iChannel1, ivec2(4,0), 0);
    vec3 raw = vec3(band(0.006, 0.06), band(0.08, 0.30), band(0.35, 0.80));
    if(iFrame < 2){
        p0 = vec4(0.); p1 = vec4(iTime, 0., 0., 0.);
        p2 = vec4(raw, 0.05); p3 = vec4(0.05, 0.05, raw.x, -10.); p4 = vec4(0.);
    }
    if(ip.x == 4){
        // loudness: RMS of the waveform in dBFS, mapped -42..-4 dB -> 0..1, VU ballistics + peak hold
        float s = 0.;
        float y = rowY(1.);
        for(int i=0; i<128; i++){
            float w = texture(iChannel0, vec2((float(i)*4. + 2.)/512., y)).r*2. - 1.;
            s += w*w;
        }
        float rms = sqrt(s/128.);
        float db = 20.*log(max(rms, 1e-5))/log(10.);
        float lv = clamp((db + 42.)/38., 0., 1.);
        float L = mix(p4.x, lv, lv > p4.x ? 1. - exp(-dt*28.) : 1. - exp(-dt*3.5));
        float pk = p4.y, hold = p4.z - dt;
        if(L >= pk){ pk = L; hold = 0.9; }
        else if(hold < 0.) pk = max(pk - dt*0.45, L);
        o = vec4(L, pk, hold, lv); return;
    }
    float k = 1. - exp(-dt*STAT_RATE);
    vec3 mean = p2.xyz;
    vec3 dev  = max(vec3(p2.w, p3.x, p3.y), vec3(0.012));
    vec3 z = (raw - mean)/dev;
    vec3 lvl = clamp(0.5 + 0.3*z, 0., 1.);
    lvl = mix(lvl, raw, 0.25);
    vec3 a = mix(vec3(1. - exp(-dt*6.)), vec3(1. - exp(-dt*30.)), step(p0.xyz, lvl));
    vec3 sm = mix(p0.xyz, lvl, a);

    float onset = smoothstep(KICK_Z, KICK_Z + 1.0, z.x)*step(0.012, raw.x - p3.z + 0.02);
    float beat = max(p0.w*exp(-dt*5.5), onset);
    bool kick = onset > 0.5 && p0.w < 0.55;

    if(ip.x == 0){ o = vec4(sm, beat); return; }
    if(ip.x == 1){
        float energy = dot(sm, vec3(0.5, 0.35, 0.15));
        float ampT = p1.x + dt*(0.5 + 1.4*energy*energy + 0.9*beat);
        float hue  = p1.y + (kick ? 0.21 + 0.13*fract(iTime*7.31) : 0.) + dt*0.008;
        float spin = p1.z + dt*(0.03 + 0.22*energy*energy) + (kick ? 0.02 : 0.);
        o = vec4(ampT, hue, spin, p1.w + (kick ? 1. : 0.));
        return;
    }
    vec3 nmean = mix(mean, raw, k);
    vec3 ndev  = mix(dev, abs(raw - mean), k);
    if(ip.x == 2){ o = vec4(nmean, ndev.x); return; }
    o = vec4(ndev.y, ndev.z, raw.x, kick ? iTime : p3.w);
}
