// https://www.shadertoy.com/view/7cXyD2
// ============================================================================
//  PRISM FLAME REACTOR v2  ::  Buffer B  (mandala of band oscilloscopes + feedback trails, HDR)
//  iChannel0 = Buffer A (audio analyser, filter nearest)
//  iChannel1 = Buffer B (itself, filter linear, wrap clamp)
//
//  Each flame layer draws nested echo rings. Ring k of layer L is assigned band 3k+L, so the
//  rings run bass (inside) -> treble (outside) across all 32 bands. Every ring is displaced
//  radially by its band's oscilloscope trace, mapped onto the mirrored quadrant angle, so the
//  four-fold mirror pattern is kept while each ring "plays" its own frequency.
// ============================================================================

Audio AU;
float T;            // amplified time
float gPx;          // pixel size in mandala units

vec3 hueRot(vec3 c, float a){
    const vec3 k = vec3(0.57735);
    float ca = cos(a);
    return c*ca + cross(k, c)*sin(a) + k*dot(k, c)*(1. - ca);
}
float neonLine(float d, float w){ return neonLineP(d, w, gPx); }

// one flame layer: lobed outline + nested band-scope echoes
vec3 flameLayer(float r, float a, float lr, float R0, float n, float ph, float len, float sharp,
                float hue, float seed, int nEcho, int band0, float loud, float sp){
    float c = abs(cos((a + ph)*n));
    float lobe = pow(c, sharp);
    float fl = fbm4(vec2(a*3. + seed, lr*2.2 - T*(0.9 + 0.15*seed)));
    float lick = pow(abs(cos((a + ph)*n*3.)), 8.)*0.3*smoothstep(0.25, 0.8, c);
    float R = R0 + 0.02 + len*(lobe + lick)*(0.75 + 0.9*(fl - 0.5) + 0.6*sp);
    vec3 col = vec3(0.);
    float reach = 0.07 + 0.42*loud;
    float u = a/(PI*0.5);                       // scope coordinate along the mirrored quadrant
    for(int k=0; k<16; k++){
        if(k >= nEcho) break;
        float fk = float(k);
        int b = min(band0 + 3*k, NB - 1);
        float lvB = bandLevel(iChannel0, b);
        float lvl = fk*(0.014 + 0.006*AU.bass + 0.0025*fk);
        if(lvl > reach + 0.1) break;
        float wob = fk*0.006*(fl - 0.5)*(1. + AU.high);
        float scope = clamp(bandTrace(iChannel0, b, u), -1.8, 1.8)*(0.0060 + 0.00045*fk)*RING_SCOPE;
        float d = r - (R + lvl + wob + scope);
        float fade = exp(-fk*0.14)*smoothstep(reach + 0.06, reach - 0.08, lvl)*(0.35 + 0.65*c);
        fade *= 0.4 + 0.9*clamp(lvB, 0., 1.3);
        col += neon(AU.hue + hue + fk*0.075 + 0.06*sin(T*0.7 + fk))*neonLine(d, 0.0015 + 0.00018*fk)*fade*1.1;
    }
    // luminous smoke hugging the outline
    float dr = r - R;
    float smoke = exp(-abs(dr)*(dr < 0. ? 22. : 9.))*(0.25 + 0.75*lobe);
    float wisp = 0.6 + 0.8*fbm4(vec2(a*8. + seed, lr*6. - T*1.5));
    col += neon(AU.hue + hue + 0.12)*smoke*wisp*(0.10 + 0.12*AU.mid)*smoothstep(reach + 0.15, 0., max(dr, 0.));
    return col;
}

vec3 mandala(vec2 uv, float loud){
    vec3 col = vec3(0.);
    vec2 q = abs(uv);
    vec2 w = vec2(fbm4(q*1.7 + vec2(0., T*0.25)), fbm4(q*1.7 + vec2(4.1, -T*0.22))) - 0.5;
    q += w*(0.035 + 0.05*AU.bass);
    float r = length(q);
    float a = atan(q.y, q.x);                 // 0 .. pi/2
    float lr = log(r + 1e-4);
    float spin = (AU.spin + 0.05*sin(iTime*0.21))*SPIN*TAU*0.25;

    float sp = specBin(iChannel0, a/(PI*0.5));
    float R0 = 0.10 + 0.035*AU.bass + 0.02*AU.beat;
    float grow = 0.65 + 0.9*loud + 0.15*AU.beat;

    float ph = AU.kicks/16.;
    float nA = 4. + 2.*mod(floor(ph), 3.);
    float nB = 4. + 2.*mod(floor(ph) + 1., 3.);
    float pm = smoothstep(0.75, 1.0, fract(ph));

    // axis crown (bands 0,3,6..), diagonal flames (1,4,7..), fine fringe (2,5,8..)
    col += flameLayer(r, a, lr, R0, 2., spin,              0.20*grow, 3.0, 0.00, 0.0, NLINES, 0, loud, sp);
    col += flameLayer(r, a, lr, R0, 2., PI*0.25 - spin*0.7, 0.17*grow, 3.5, 0.58, 3.7, NLINES, 1, loud, sp);
    if(pm < 0.001){
        col += flameLayer(r, a, lr, R0, nA, spin*1.6, 0.09*grow, 5.0, 0.30, 7.3, NLINES - 1, 2, loud, sp);
    } else {
        col += mix(flameLayer(r, a, lr, R0, nA, spin*1.6, 0.09*grow, 5.0, 0.30, 7.3, NLINES - 1, 2, loud, sp),
                   flameLayer(r, a, lr, R0, nB, spin*1.6, 0.09*grow, 5.0, 0.30, 7.3, NLINES - 1, 2, loud, sp), pm);
    }

    // inner echoes inside the dark core: sub-bass scopes
    float fl = fbm4(vec2(a*4., lr*2.6 - T*0.9));
    float u = a/(PI*0.5);
    for(int k=1; k<6; k++){
        float fk = float(k);
        float scope = clamp(bandTrace(iChannel0, k - 1, u), -1.8, 1.8)*0.004*RING_SCOPE;
        float d = r - (R0 - fk*0.015 + 0.010*(fl - 0.5)*fk + scope);
        col += neon(AU.hue + 0.62 + fk*0.06)*neonLine(d, 0.0012)*0.45*exp(-fk*0.35)*(0.5 + bandLevel(iChannel0, k - 1));
    }
    // hot ring on the core edge, plays the deepest band
    float s0 = clamp(bandTrace(iChannel0, 0, u), -1.8, 1.8)*0.006*RING_SCOPE;
    col += neon(AU.hue + 0.85)*neonLine(r - R0 - 0.01 - s0, 0.002)*(0.6 + 1.2*AU.beat);
    col *= mix(0.2, 1., smoothstep(R0*0.5, R0, r));

    // kick shockwave ring
    float sw = AU.sinceKick;
    if(sw < 1.6){
        float rr = R0 + 0.12 + sw*0.6;
        float d = length(uv) - (rr + 0.015*(fl - 0.5));
        col += neon(AU.hue + 0.1)*neonLine(d, 0.0012 + sw*0.002)*exp(-sw*4.5)*1.1;
    }

    // sparks flying outward on highs
    {
        float an = atan(uv.y, uv.x);
        float cells = 48.;
        float ca = floor(an/TAU*cells);
        float rsp = lr*3. - T*1.6 - hash11(ca)*7.;
        float cr = floor(rsp);
        float h = hash12(vec2(ca, cr));
        if(h > 0.84){
            float fa = fract(an/TAU*cells) - 0.5;
            float frr = fract(rsp) - 0.5;
            float d = length(vec2(fa*2.2, frr*0.9));
            float s = smoothstep(0.10, 0.0, d)*smoothstep(R0*1.5, R0*2.5, r);
            col += neon(h*3. + AU.hue)*s*(0.2 + 2.0*AU.high*AU.high);
        }
    }
    return col;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord){
    AU = getAudio(iChannel0, iTime);
    T = AU.t;
    float loud = smoothstep(0.35, 0.9, AU.bass*0.6 + AU.mid*0.4);
    float zoom = 1.25 - 0.45*loud - 0.06*AU.beat;
    gPx = zoom/iResolution.y;

#if QUALITY == 0
    const int AA = 1;
#elif QUALITY == 1
    const int AA = 2;
#else
    const int AA = 3;
#endif
    vec3 col = vec3(0.);
    for(int sy=0; sy<AA; sy++)
    for(int sx=0; sx<AA; sx++){
        vec2 jit = (vec2(float(sx), float(sy)) + 0.5)/float(AA) - 0.5;
        vec2 uv = (fragCoord + jit - 0.5*iResolution.xy)/iResolution.y;
        col += mandala(uv*zoom, loud);
    }
    col /= float(AA*AA);

#if TRAILS
    vec2 suv = fragCoord/iResolution.xy;
    vec2 c = suv - 0.5;
    float fps = 1./max(iTimeDelta, 1e-3);
    float push = (0.004 + 0.008*AU.bass + 0.012*AU.beat)*(60./fps);
    c.x *= iResolution.x/iResolution.y;
    c = rot2(0.004*(60./fps)*sin(iTime*0.3))*c*(1. - push);
    c.x /= iResolution.x/iResolution.y;
    vec3 prev = texture(iChannel1, c + 0.5).rgb;
    prev = hueRot(prev, 0.05*(60./fps));
    float decay = pow(TRAIL_DECAY, 60./fps);
    if(iFrame < 2) prev = vec3(0.);
    col = max(col, prev*decay*0.6);
#endif
    fragColor = vec4(min(col, vec3(20.)), 1.);
}
