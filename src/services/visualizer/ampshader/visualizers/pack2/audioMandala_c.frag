// https://www.shadertoy.com/view/7cXyD2
// ============================================================================
//  PRISM FLAME REACTOR v2  ::  Buffer C  (centre oscilloscope with phosphor fall-off trails)
//  iChannel0 = Buffer A (filter nearest)     iChannel1 = Buffer C (itself, filter linear, clamp)
//
//  The waveform beam across the frame, mirrored about the centre line. Each frame the previous
//  image is pulled outward (away from the beam), slightly softened and faded, so every frame of
//  the scope leaves a ghost that falls away from the line. Glow profile and colour cycling are a
//  nod to XorDev's "Waveform" (1/d glow, cosine colour drift), mapped onto our neon palette.
// ============================================================================

void mainImage(out vec4 fragColor, in vec2 fragCoord){
    Audio AU = getAudio(iChannel0, iTime);
    vec2 R = iResolution.xy;
    float ar = R.x/R.y;
    vec2 uv = (fragCoord - 0.5*R)/R.y;
    float x = fragCoord.x/R.x;
    float xm = abs(x - 0.5)*2.;
    float y = abs(uv.y);
    float px = 1./R.y;

    // ---- current beam (same shape as v1's centre line)
    float wv = waveAt(iChannel0, 0.5 + 0.5*xm);
    float env = 0.55 + 0.45*smoothstep(1.0, 0.1, xm);
    float amp = (0.018 + 0.07*AU.mid + 0.04*AU.beat)*env;
    float h = abs(wv)*amp;
    float d = y - h;
    // draw the signed trace too (mirrored), so the scope shape reads, not just its envelope
    float w = 0.0013;
    float core = smoothstep(w + px*1.5, w - px*0.5, abs(d));
    float glow = 0.0016/(abs(d) + 0.0016);                    // Xor-like 1/d halo
    vec3 hueC = neon(AU.hue + 0.86 + 0.18*xm + 0.06*sin(iTime*0.5 + xm*3.));
    vec3 hot = mix(hueC, vec3(1.), 0.35);
    vec3 col = hot*core*1.1 + hueC*glow*glow*0.35;
    col *= smoothstep(0.0, 0.04, 1. - xm) ;                   // soft ends at the frame edge

    // ---- phosphor trail: previous frame, pulled outward and faded
    float fps = 1./max(iTimeDelta, 1e-3);
    float k = 60./fps;
    // ghosts fall away from the beam at a constant speed (faster on kicks), like phosphor smear
    float fall = (0.0011 + 0.0016*AU.beat + 0.0008*AU.loud)*k;
    vec2 q = vec2(uv.x*(1. - 0.002*k), sign(uv.y)*max(abs(uv.y) - fall, 0.));
    vec2 sq = vec2(q.x/ar + 0.5, q.y + 0.5);
    vec3 prev = texture(iChannel1, sq).rgb;
    float decay = pow(SCOPE_DECAY, k);
    // ghosts cool down toward the palette's next hue as they fall away
    prev = mix(prev, prev.gbr*0.9 + prev*0.1, 0.03*k);
    if(iFrame < 2) prev = vec3(0.);
    col = max(col, prev*decay);
    // never let a ghost bloom whiter than the live beam
    fragColor = vec4(min(col, vec3(6.)), 1.);
}
