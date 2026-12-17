// https://www.shadertoy.com/view/scXBz4
// ============================================================
//  SYNTH SCOPE  -  delay-embedded phase-portrait oscilloscope
//  Reverse-engineered from gorkulus "Synth Study 1"
//  https://x.com/gorkulus/status/2040933828676784453?s=20
//  Common tab   (DJ D$ copy: bigger figure + thicker beam, it plays on a small studio monitor)
// ============================================================
// The trick: plot the waveform against a delayed copy of itself,
// rotated 45 deg.   X = s(t) + s(t-T)   (body)
//                   Y = s(t) - s(t-T)   (edge)
// Dull / pure tone -> collapses to a flat horizontal figure
// Rich timbre      -> opens up vertically
// Square-ish wave  -> square rotated 45 deg = the diamond
// Vertical gain also follows FFT brightness, like the original.

#define TAP        40      // delay in waveform samples (24..64). bigger = more diamond
#define YGAIN_DULL 0.35    // vertical gain when the patch is dark
#define YGAIN_HOT  1.15    // vertical gain when the patch is bright
#define BR_LO      0.36    // brightness calibration (FFT 0..1)
#define BR_HI      0.60
#define SCALE      0.40    // overall size
#define STEP       1       // 1 = every sample, 2 = half the segments (2x faster)
#define CORE_W     0.0055  // hot core width (screen units)
#define HALO_W     0.0150  // soft halo width
#define DECAY      0.78    // phosphor persistence per frame (60fps)
#define TUMBLE     0.30    // 3D wobble (0 = flat 2D scope)
