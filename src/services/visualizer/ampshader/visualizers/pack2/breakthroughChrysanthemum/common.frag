// https://www.shadertoy.com/view/s3ySzz
// ============================================================
//  BREAKTHROUGH // Chrysanthemum Engine  -  Common tab
//  Switches live here. Common needs no iChannels.
// ============================================================

#define AUDIO_REACTIVE 1     // 1 = music driven (Buffer A analyser), 0 = runs on iTime only
#define PARALLAX_MODE  0     // 0 auto-cycle all, 1 straight dive (source match), 2 serpent path,
                             // 3 helix twist, 4 breathing accordion, 5 orbit look-around
#define SCENE_SECONDS  13.0  // time per scene (lattice, jewel, mushrooms, gyroscopes, mandala)
#define BEAT_Z         1.7   // kick sensitivity: spectral-flux z-score of the 45-140 Hz band (lower = more kicks)
#define DROP_Z         3.5   // a kick this strong SWITCHES PALETTE (lower = more switches)
#define PAL_COOLDOWN   1.2   // min seconds between palette switches
#define PAL_MAX_HOLD   4.5   // after this many seconds the next ordinary kick switches palette too
#define QUALITY        1     // 0 = fast (fewer march steps), 1 = full

#define PI  3.14159265
#define TAU 6.28318531

mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float hash31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }

// six cosine palettes (a + b*cos(TAU*(c*x + d))), tuned around the reference videos
const vec3 PA[6] = vec3[6](vec3(.50,.50,.50), vec3(.55,.30,.75), vec3(.45,.60,.35), vec3(.65,.35,.40), vec3(.40,.55,.80), vec3(.45,.45,.35));
const vec3 PB[6] = vec3[6](vec3(.50,.50,.50), vec3(.45,.35,.35), vec3(.50,.45,.50), vec3(.40,.30,.40), vec3(.40,.40,.30), vec3(.50,.45,.45));
const vec3 PC[6] = vec3[6](vec3(1.0,1.0,1.0), vec3(1.0,1.0,1.0), vec3(1.0,1.0,.50), vec3(1.0,.70,.40), vec3(1.0,1.0,1.0), vec3(1.0,1.0,1.0));
const vec3 PD[6] = vec3[6](vec3(.00,.33,.67), vec3(.70,.85,.10), vec3(.80,.90,.30), vec3(.00,.15,.20), vec3(.00,.10,.20), vec3(.30,.20,.55));
vec3 cpal(float x, int i){ return PA[i] + PB[i] * cos(TAU * (PC[i] * x + PD[i])); }
