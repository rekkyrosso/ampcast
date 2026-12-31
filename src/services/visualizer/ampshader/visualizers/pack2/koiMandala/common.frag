// https://www.shadertoy.com/view/sfXcWH
// =====================================================================================
//  COMMON  (shared helpers. The top block is identical in every shader of this set.)
// =====================================================================================
#define PI  3.14159265
#define TAU 6.28318531

// ---- audio state written by Buffer A (pass the channel Buffer A is bound to) ----
#define A_ENV(ch)   texelFetch(ch, ivec2(0, 0), 0)   // x kick  y mid  z high  w drop amount
#define A_PHASE(ch) texelFetch(ch, ivec2(1, 0), 0)   // integrals of the above (smooth audio clocks)
#define A_BEAT(ch)  texelFetch(ch, ivec2(2, 0), 0)   // x secs since kick  y kick count  z eased count
// soft kick flash: rises in ~70 ms, fades over ~300 ms, no hard edge
float beatPulse(float secsSinceKick) { float x = secsSinceKick / 0.07; return x * exp(1.0 - x); }

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2  hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }

float vnoise(vec2 p)
{
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
// value noise that wraps in x every `per` units (for seamless noise around a circle)
float vnoiseP(vec2 p, float per)
{
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    float x0 = mod(i.x, per), x1 = mod(i.x + 1.0, per);
    return mix(mix(hash21(vec2(x0, i.y)), hash21(vec2(x1, i.y)), f.x), mix(hash21(vec2(x0, i.y + 1.0)), hash21(vec2(x1, i.y + 1.0)), f.x), f.y);
}
float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }

// warm psychedelic palette: orange -> magenta -> blue -> lime -> orange
vec3 pal(float t) { return vec3(0.6, 0.4, 0.45) + vec3(0.4, 0.4, 0.45) * cos(TAU * (t + vec3(0.0, 0.25, 0.55))); }
// full spectrum, used for oily thin-film sheen
vec3 spectrum(float t) { return 0.5 + 0.5 * cos(TAU * (t + vec3(0.0, 0.33, 0.67))); }
