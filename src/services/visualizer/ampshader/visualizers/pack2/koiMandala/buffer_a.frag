// https://www.shadertoy.com/view/sfXcWH
// =====================================================================================
//  BUFFER A  ::  AUDIO BRAIN   (identical in every shader of this set, paste it as-is)
// =====================================================================================
//  Shadertoy setup for this tab:
// iChannel0: Audio            <- your music (Misc > Music / SoundCloud / Microphone)
// iChannel1: Buffer A (nearest, clamp)   <- this same buffer, so it can remember state
//
//  Why this exists: the raw Shadertoy FFT is compressed into decibels and wiggles every
//  frame. Reading it directly gives jitter and a bass band that sits near 1.0 all the time.
//  This buffer turns it into slow, musical control signals and stores them in 5 pixels of
//  the bottom row. The Image tab only ever reads those 5 pixels.
//
//    pixel 0  ENV    x = kick/sub envelope   y = mid envelope   z = high envelope
//                    w = "drop" amount: 0 in a breakdown, 1 when the sub bass is pounding
//    pixel 1  PHASE  running integrals of ENV. These only ever grow, so anything driven by
//                    them speeds up and slows down with the music but can never jump.
//    pixel 2  BEAT   x = seconds since last kick   y = kick count
//                    z = kick count eased (glides to each new integer in ~0.12 s)
//    pixel 3  LO     slow-tracked floor of each band   (auto gain, internal; w = last frame's punch level)
//    pixel 4  HI     slow-tracked ceiling of each band (auto gain, internal)
//
//  Tuned on a 136 BPM psytrance track. On a loud master the sub bins (20-90 Hz) sit clipped at
//  1.0 in Shadertoy's FFT, so they cannot show a kick at all. The kick is read from its punch
//  at 130-280 Hz instead, and the clipped sub bins are used only to tell "drop" from "breakdown".
// =====================================================================================

float bandAvg(float a, float b)
{
    float s = 0.0;
    for (int i = 0; i < 8; i++)
    {
        float k = mix(a, b, (float(i) + 0.5) / 8.0);
        s += texture(iChannel0, vec2((k + 0.5) / 512.0, 0.25)).x;
    }
    return s / 8.0;
}

void mainImage(out vec4 O, in vec2 U)
{
    ivec2 I = ivec2(U);
    O = vec4(0.0);
    if (I.y > 0 || I.x > 4) return;

    vec4 env = texelFetch(iChannel1, ivec2(0, 0), 0);
    vec4 pha = texelFetch(iChannel1, ivec2(1, 0), 0);
    vec4 bt  = texelFetch(iChannel1, ivec2(2, 0), 0);
    vec4 lo  = texelFetch(iChannel1, ivec2(3, 0), 0);
    vec4 hi  = texelFetch(iChannel1, ivec2(4, 0), 0);

    // kick punch 130-280 Hz, mids 450-1950 Hz, highs 4.3-8.6 kHz, and the sub 20-90 Hz
    vec3 v = vec3(bandAvg(6.0, 13.0), bandAvg(20.0, 90.0), bandAvg(200.0, 400.0));
    float sub = bandAvg(1.0, 4.0);

    if (iFrame == 0)
    {
        env = vec4(0.0); pha = vec4(0.0); bt = vec4(9.0, 0.0, 0.0, 1.0);
        lo = vec4(v, v.x); hi = vec4(v + 0.1, 0.0);
    }
    float dt = clamp(iTimeDelta, 1.0 / 240.0, 1.0 / 20.0);

    // auto gain: floor falls fast and rises slowly, ceiling rises fast and falls slowly
    float kSlow = 1.0 - exp(-dt / 5.0), kFast = 1.0 - exp(-dt / 0.05);
    lo.xyz = mix(lo.xyz, v, mix(vec3(kSlow), vec3(kFast), step(v, lo.xyz)));
    hi.xyz = mix(hi.xyz, v, mix(vec3(kSlow), vec3(kFast), step(hi.xyz, v)));
    vec3 n = clamp((v - lo.xyz) / max(hi.xyz - lo.xyz, vec3(0.12, 0.07, 0.09)), 0.0, 1.0);

    // is the band actually present, or are we stretching a noise floor?
    vec3 pres = smoothstep(vec3(0.55, 0.35, 0.20), vec3(0.80, 0.55, 0.38), hi.xyz);
    vec3 tgt = pow(n, vec3(1.6, 1.3, 1.3)) * pres;

    // envelope followers: quick but not instant attack, long release = punchy, never jittery
    vec3 att = 1.0 - exp(-dt / vec3(0.030, 0.050, 0.040));
    vec3 rel = 1.0 - exp(-dt / vec3(0.300, 0.400, 0.300));
    env.xyz += (tgt - env.xyz) * mix(rel, att, step(env.xyz, tgt));
    env.w   += (smoothstep(0.72, 0.90, sub) - env.w) * (1.0 - exp(-dt / 1.2));

    pha += env * dt;

    // kick detector: a fast upward jump into the top of the range, with hysteresis
    // (re-arms only after the punch band has fallen away again)
    float rise = (v.x - lo.w) / (dt * 60.0);
    if (bt.w > 0.5 && n.x > 0.55 && rise > 0.02 && pres.x > 0.3) { bt.x = 0.0; bt.y += 1.0; bt.w = 0.0; }
    else { bt.x += dt; if (n.x < 0.35) bt.w = 1.0; }
    lo.w = v.x;
    bt.z += (bt.y - bt.z) * (1.0 - exp(-dt / 0.12));

    O = I.x == 0 ? env : I.x == 1 ? pha : I.x == 2 ? bt : I.x == 3 ? lo : hi;
}
