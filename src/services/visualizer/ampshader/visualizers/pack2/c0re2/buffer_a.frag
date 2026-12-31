// https://www.shadertoy.com/view/scScRt
/**
* c0re
* by spleennooname <https://github.com/spleennooname>
*
* shadertoy port of  https://www.instagram.com/p/C6lfpyltf9n/
*
* License: Creative Commons (CC BY-NC-ND 4.0)
*
*/

#define BASS_BINS 16         // the lowest bins averaged as bass (kick, bass line). more = slower, muddier bass
#define TREBLE_BIN 256       // bins from here to 511 averaged as treble (hats, cymbals). lower = more mids leak in
#define PEAK_RELEASE .15     // 1/s, how fast the running peak each band is divided by falls back. higher = quiet passages get boosted sooner
#define PEAK_FLOOR .05       // the peak never falls under this, so the hiss of a quiet room is not boosted to full scale
#define SPIN_AUDIO .06       // fold rotation in turns per second at level 1. At level 0 it stops
#define ATTACK 12.           // 1/s, how fast a value follows a rise (faster = snappier beat)
#define RELEASE 3.           // 1/s, how fast it falls back
#define SLOW_RATE 1.0        // 1/s, how fast the slow bass average follows. lower = longer memory, more of the bass line counts as a hit
#define ONSET_GAIN 4.        // hit = (bass - slow bass) * this, capped at 1. higher = softer kicks reach full strength
#define ONSET_RELEASE 8.     // 1/s, how fast a hit fades. higher = shorter, snappier hits
#define SILENCE .005         // spectrum mean under this counts as silence: everything eases to 0 and the fold stands still

// state, in row 0:
// (0,0) x level, y bass, z treble (each divided by its running peak, so 0..1), w fold phase in turns
// (1,0) x bass hit 0..1, y slow bass average
// (2,0) xyz running peaks of the raw level, bass and treble

// pixel i of last frame, or init on the first frame
vec4 prev(int i, vec4 init) {
    vec4 p = iFrame > 0 ? texelFetch(iChannel1, ivec2(i, 0), 0) : init;
    // a NaN would sit in the feedback forever
    return any(isnan(p)) ? init : p;
}

void mainImage(out vec4 O, vec2 U) {
    O = vec4(0);
    if (U.x > 3. || U.y > 1.) return;

    // row 0 is the spectrum, low to high frequency. The browser already maps each bin
    // to 0..1 on a dB scale and smooths it over time, so plain averages read well.
    // All three pixels run the loop: each needs the whole state to write its share
    vec3 s = vec3(0);
    // min(0, iFrame): otherwise the compiler unrolls 512 fetches
    for (int i = 0; i < 512 + min(0, iFrame); i++)
        s += texelFetch(iChannel0, ivec2(i, 0), 0).x * vec3(1, float(i < BASS_BINS), float(i >= TREBLE_BIN));
    vec3 raw = s / vec3(512, BASS_BINS, 512 - TREBLE_BIN);
    float dt = clamp(iTimeDelta, 0., .1);

    // automatic gain: each band over its own peak, which jumps up at once and decays slowly.
    // A quiet track or the mic gets to about 1 like a loud one, and the treble,
    // low on the dB scale, still moves
    vec3 peak = max(raw, max(prev(2, vec4(raw, 0)).xyz * exp(-PEAK_RELEASE * dt), PEAK_FLOOR)),
         tg = raw / peak;
    // a faint noise floor would keep the fold creeping. Force all to 0
    bool quiet = raw.x < SILENCE;
    if (quiet) tg = vec3(0);

    vec4 p = prev(0, vec4(tg, 0));
    vec3 k = 1. - exp(-mix(vec3(RELEASE), vec3(ATTACK), step(p.xyz, tg)) * dt),
         v = p.xyz + (tg - p.xyz) * k;

    // bass hit: how far the bass rises over its slow average, so a steady bass line
    // cancels out and a kick shows. It jumps up at once and fades at ONSET_RELEASE
    vec4 q = prev(1, vec4(0, tg.y, 0, 0));
    float hit = quiet ? 0. : min(ONSET_GAIN * max(tg.y - q.y, 0.), 1.),
          on = max(hit, q.x * exp(-ONSET_RELEASE * dt)),
          slow = q.y + (tg.y - q.y) * (1. - exp(-SLOW_RATE * dt));

    int i = int(U.x);
    // phase is integrated, so a louder passage speeds the rotation up without a jump
    // shortcut: needs float32 buffers, on 16-bit ones (some phones) a slow rotation stalls; carry the remainder if phones matter
    O = i == 0 ? vec4(v, fract(p.w + dt * SPIN_AUDIO * v.x))
      : i == 1 ? vec4(on, slow, 0, 0)
      : vec4(peak, 0);
}
