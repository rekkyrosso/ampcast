// https://www.shadertoy.com/view/NcjcWd
// =====================================================================
// NEON GLASS BOUQUET - Buffer A: audio analyser (ArthurTent style)
// iChannel0 = music (SoundCloud / Music), iChannel1 = Buffer A ITSELF (the smoothing needs last frame)
// Only a 64x2 corner does work. Layout:
//  (0,0) smoothed bass, mid, high, beat envelope
//  (1,0) amplified time, hue kick accumulator, extra rotation, slow bass average
//  (2,0) previous beat (for kick edge detection)
//  (3,0) hi-hat envelope, kick count, seconds since last kick, idle (1 = no music: synthetic groove)
//  (4,0) slow high average, long-term loudness
//  row 1: 64-bin smoothed spectrum (fast attack, slow fall)
// =====================================================================

float fftAt(float x) { return texture(iChannel0, vec2(x, 0.25)).x; }

float band(float a, float b) {
    float s = 0.0;
    for (int i = 0; i < 8; i++) s += fftAt(mix(a, b, (float(i) + 0.5) / 8.0));
    return s / 8.0;
}

void mainImage(out vec4 O, in vec2 fc) {
    ivec2 p = ivec2(fc);
    if (p.y > 1 || p.x > 63) { O = vec4(0.0); return; }
#if AUDIO_REACTIVE
    vec4 prev = texelFetch(iChannel1, p, 0);
    bool init = iFrame < 2;
    float dt = clamp(iTimeDelta, 0.0, 0.1);
    vec4 A0 = texelFetch(iChannel1, ivec2(0, 0), 0);
    vec4 A1 = texelFetch(iChannel1, ivec2(1, 0), 0);
    vec4 A3 = texelFetch(iChannel1, ivec2(3, 0), 0);
    vec4 A4 = texelFetch(iChannel1, ivec2(4, 0), 0);
    float idle = init ? 1.0 : A3.w;
    // synthetic 124 bpm groove, so the piece never sits dead while the music is paused or blocked
    float bt = iTime * 124.0 / 60.0;
    float synK = exp(-fract(bt) * 6.0);
    float synH = exp(-fract(bt * 2.0 + 0.5) * 14.0);

    if (p.y == 1) {
        float x = (float(p.x) + 0.5) / 64.0;
        float f = fftAt(0.004 + 0.9 * x * x);   // squash the lows apart
        float syn = (synK * (1.0 - x) * 0.9 + synH * x * 0.6) * (0.55 + 0.45 * sin(x * 23.0 + iTime * 1.7));
        f = mix(f, syn, idle);
        float s = init ? f : (f > prev.x ? mix(prev.x, f, 0.6) : max(f, prev.x - dt * 1.4));
        O = vec4(s, 0.0, 0.0, 1.0);
        return;
    }
    vec3 raw = vec3(band(0.0, 0.06), band(0.1, 0.35), band(0.5, 0.9));
    vec3 now = mix(raw, vec3(0.3 + 0.55 * synK, 0.3 + 0.1 * synK, 0.12 + 0.35 * synH), idle);
    float prevBeat = texelFetch(iChannel1, ivec2(2, 0), 0).x;
    bool kick = A0.w > 0.97 && prevBeat < 0.97;
    if (p.x == 0) {
        vec3 sm = init ? now : mix(prev.xyz, now, 1.0 - exp(-dt * 22.0));
        float slow = init ? now.x : A1.w;
        bool onset = now.x > slow * BEAT_THRESH && now.x > 0.22;
        float beat = max((init ? 0.0 : prev.w) * exp(-dt * 6.0), onset ? 1.0 : 0.0);
        O = vec4(sm, beat);
    } else if (p.x == 1) {
        if (init) { O = vec4(0.0, 0.0, 0.0, 0.3); return; }
        float energy = dot(A0.xyz, vec3(0.5, 0.3, 0.2));
        float ampT = prev.x + dt * (0.55 + energy * energy * 2.2 + A0.w * 0.9);
        float hueK = prev.y;
        if (kick) hueK += 0.11;                      // signature colour jump on each new kick
        float rot = prev.z + dt * energy * 0.35;
        float slow = mix(prev.w, A0.x, 1.0 - exp(-dt * 1.5));
        O = vec4(ampT, fract(hueK), rot, slow);
    } else if (p.x == 2) {
        O = vec4(A0.w, 0.0, 0.0, 1.0);
    } else if (p.x == 3) {
        if (init) { O = vec4(0.0, 0.0, 10.0, 1.0); return; }
        float hat = max(prev.x * exp(-dt * 10.0), (now.z > A4.x * 1.3 && now.z > 0.1) ? 1.0 : 0.0);
        float cnt = mod(prev.y + (kick ? 1.0 : 0.0), 1024.0);
        float tk = kick ? 0.0 : min(prev.z + dt, 10.0);
        float idleTarget = A4.y < 0.015 ? 1.0 : 0.0;     // nothing coming in from the music input
        O = vec4(hat, cnt, tk, mix(prev.w, idleTarget, 1.0 - exp(-dt * 1.5)));
    } else if (p.x == 4) {
        if (init) { O = vec4(now.z, 0.0, 0.0, 1.0); return; }
        float sh = mix(prev.x, now.z, 1.0 - exp(-dt * 2.0));
        float e = dot(raw, vec3(0.5, 0.3, 0.2));
        float loud = mix(prev.y, e, 1.0 - exp(-dt * (e > prev.y ? 4.0 : 0.4)));
        O = vec4(sh, loud, 0.0, 1.0);
    } else {
        O = vec4(0.0);
    }
#else
    O = vec4(0.0);
#endif
}
