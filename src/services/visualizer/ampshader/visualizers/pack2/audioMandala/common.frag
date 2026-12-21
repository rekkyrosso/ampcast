// https://www.shadertoy.com/view/7cXyD2
// ============================================================================
//  PRISM FLAME REACTOR v2  ::  Common tab
//  Mirrored neon flame mandala. Every nested ring is an oscilloscope of its own
//  frequency band (32 bands, bass inside, treble outside). A phosphor-trail scope beam
//  with ghost LED loudness meters runs across the frame over a parallaxed nebula.
//  ArthurTent / ShaderAmp style: FFT driven, amplified time, slow spin, hue jumps on kicks.
// ============================================================================

// ------------------------------------------------------------------ SWITCHES
#define AUDIO_REACTIVE 1     // 1 = driven by the music on Buffer A iChannel0, 0 = self-running
#define SCOPE_SOURCE 1       // 1 = real band-passed scope traces from the offline renderer's "pro" audio
                             //     texture (tools/st.py, ext_bands 32). 0 = Shadertoy fallback: traces are
                             //     synthesised from the FFT (use 0 when pasting into shadertoy.com)
#define QUALITY 1            // mandala supersampling: 0 = 1 spp (live), 1 = 4 spp, 2 = 9 spp (offline)
#define TRAILS 1             // 1 = mandala feedback trails stream outward
#define TRAIL_DECAY 0.78     // mandala trail persistence per 60 fps frame
#define SCOPE_DECAY 0.935    // centre scope phosphor persistence per 60 fps frame
#define RING_SCOPE 1.0       // how hard each ring wiggles with its band (0 = classic smooth rings)
#define LEDS 1               // ghost LED loudness meters on the centre line
#define NEBULA 1             // parallaxed nebula background
#define NLINES 11            // echoes on the two main flame layers (fringe layer gets NLINES-1)
#define BLOOM 1.0
#define SPIN 1.0

#define NB 32                // number of frequency bands / scope rings
#define PI 3.14159265
#define TAU 6.28318531

// ------------------------------------------------------------------ UTILS
float hash11(float p){ p = fract(p*.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y)*p3.z); }
float vnoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    vec2 u = f*f*(3.-2.*f);
    float a = hash12(i), b = hash12(i+vec2(1,0)), c = hash12(i+vec2(0,1)), d = hash12(i+vec2(1,1));
    return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
}
float fbm4(vec2 p){
    float s = 0., a = .5;
    for(int i=0;i<4;i++){ s += a*vnoise(p); p = mat2(1.6,1.2,-1.2,1.6)*p; a *= .5; }
    return s;
}
mat2 rot2(float a){ float c = cos(a), s = sin(a); return mat2(c,-s,s,c); }
// neon palette: x=0 red, .17 magenta, .33 blue, .5 cyan, .67 green, .83 yellow
vec3 neon(float x){
    vec3 c = 0.5 + 0.5*cos(TAU*(x + vec3(0.0, 0.33, 0.67)));
    c = pow(c, vec3(1.6));
    return c/(max(max(c.r, c.g), c.b) + 1e-3);
}
// thin neon line with a soft glow tail; d and w in the same units, px = pixel size
float neonLineP(float d, float w, float px){
    float ad = abs(d);
    float core = smoothstep(w + px*1.5, w - px*0.5, ad);
    float glow = w*1.2/(ad + w*1.2);
    return core + glow*glow*0.3;
}

// ------------------------------------------------------------------ AUDIO
// Buffer A layout:
//  row 0: (0) bass, mid, high, beat  (1) ampTime, hue, spin, kickCount  (2,3) running stats,
//         (3).w last kick time        (4) loudness, peak hold, hold timer, raw loudness
//  row 1: 64 smoothed spectrum bins       row 2: 512 waveform samples (-1..1)
//  row 3+b (b < NB): 512-sample scope trace of band b
//  row 3+NB: x < NB smoothed band levels
struct Audio { float bass, mid, high, beat, t, hue, spin, kicks, sinceKick, loud, peak; };

Audio getAudio(sampler2D ch, float time){
    Audio A;
#if AUDIO_REACTIVE
    vec4 a0 = texelFetch(ch, ivec2(0,0), 0);
    vec4 a1 = texelFetch(ch, ivec2(1,0), 0);
    vec4 a3 = texelFetch(ch, ivec2(3,0), 0);
    vec4 a4 = texelFetch(ch, ivec2(4,0), 0);
    A.bass = a0.x; A.mid = a0.y; A.high = a0.z; A.beat = a0.w;
    A.t = a1.x; A.hue = a1.y; A.spin = a1.z; A.kicks = a1.w;
    A.sinceKick = max(time - a3.w, 0.);
    A.loud = a4.x; A.peak = a4.y;
#else
    float ph = time*0.5;
    float k = fract(ph);
    A.beat = exp(-k*5.);
    A.bass = 0.5 + 0.25*sin(time*0.4) + 0.2*A.beat;
    A.mid = 0.5 + 0.2*sin(time*0.31 + 1.);
    A.high = 0.45 + 0.2*sin(time*0.53 + 2.);
    A.t = time; A.kicks = floor(ph);
    A.hue = A.kicks*0.23 + time*0.01;
    A.spin = time*0.06;
    A.sinceKick = k*2.;
    A.loud = 0.45 + 0.25*sin(time*0.7) + 0.2*A.beat;
    A.peak = A.loud + 0.1;
#endif
    return A;
}
float specBin(sampler2D ch, float x){        // x 0..1 -> smoothed spectrum
#if AUDIO_REACTIVE
    float fx = clamp(x, 0., 1.)*63.;
    float a = texelFetch(ch, ivec2(int(fx), 1), 0).x;
    float b = texelFetch(ch, ivec2(min(int(fx) + 1, 63), 1), 0).x;
    return mix(a, b, fract(fx));
#else
    return 0.45 + 0.3*sin(x*9. + iTime*1.3)*sin(x*3.1 - iTime*0.7);
#endif
}
float waveAt(sampler2D ch, float x){         // x 0..1 -> waveform -1..1
#if AUDIO_REACTIVE
    float fx = clamp(x, 0., 1.)*511.;
    float a = texelFetch(ch, ivec2(int(fx), 2), 0).x;
    float b = texelFetch(ch, ivec2(min(int(fx) + 1, 511), 2), 0).x;
    return mix(a, b, fract(fx));
#else
    return 0.35*sin(x*40. + iTime*6.)*sin(x*7. - iTime);
#endif
}
// band b scope trace at u 0..1 (one quadrant of the ring)
float bandTrace(sampler2D ch, int b, float u){
#if AUDIO_REACTIVE
    float fx = clamp(u, 0., 1.)*511.;
    int ix = int(fx);
    float a = texelFetch(ch, ivec2(ix, 3 + b), 0).x;
    float c = texelFetch(ch, ivec2(min(ix + 1, 511), 3 + b), 0).x;
    return mix(a, c, fract(fx));
#else
    float fb = float(b);
    return 0.5*sin(u*TAU*(3. + fb*0.28) + iTime*(1.5 + fb*0.37))*(0.6 + 0.4*sin(iTime*0.7 + fb));
#endif
}
float bandLevel(sampler2D ch, int b){
#if AUDIO_REACTIVE
    return texelFetch(ch, ivec2(b, 3 + NB), 0).x;
#else
    return 0.5 + 0.3*sin(iTime*0.9 + float(b)*0.7);
#endif
}
