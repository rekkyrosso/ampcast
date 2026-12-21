// https://www.shadertoy.com/view/7cXyD2
// ============================================================================
//  PRISM FLAME REACTOR v2  ::  Image  (nebula + composite + LEDs + wires + bloom + tonemap)
//  iChannel0 = Buffer B (mandala, filter MIPMAP, wrap clamp)
//  iChannel1 = Buffer A (audio, filter nearest)
//  iChannel2 = Buffer C (scope trails, filter MIPMAP, wrap clamp)
// ============================================================================

Audio AU;
float T;
float gPx;
float neonLine(float d, float w){ return neonLineP(d, w, gPx); }

// ------------------------------------------------------------------ parallax nebula
vec3 nebula(vec2 uv, float zoom, float spin){
    vec3 col = vec3(0.);
    float hueN = AU.hue*0.35 + 0.62;           // follows the kick hue jumps, but lazily
    for(int L=0; L<3; L++){
        float fL = float(L);
        float depth = 1. + fL*0.9;               // layer 0 nearest
        float z = pow(zoom/1.25, 1.2/depth);     // near layers breathe with the mandala, far ones barely
        vec2 p = uv*z*(1.1 + fL*0.55);
        p = rot2(spin*0.25/depth + fL*1.7)*p;
        p += vec2(iTime*0.007*(3. - fL), iTime*0.0035*(fL + 1.)) + fL*13.1;
        vec2 wq = vec2(fbm4(p*1.25 + fL*5.), fbm4(p*1.25 - fL*3. + 7.));
        float n = fbm4(p*1.8 + wq*1.7 + fL*11.);
        float dens = smoothstep(0.40, 0.86, n);
        float fil = pow(1. - abs(fbm4(p*3.6 + wq*2.2)*2. - 1.), 7.);      // glowing filaments
        float dust = smoothstep(0.55, 0.75, fbm4(p*2.7 - wq + 3.));         // dark lanes
        vec3 c = mix(neon(hueN + fL*0.11), neon(hueN + 0.30 + fL*0.08), smoothstep(0.3, 0.7, wq.x));
        c = mix(c, vec3(0.45, 0.25, 0.9), 0.35);                         // keep it deep-space indigo
        float inten = (0.19 + 0.10*AU.bass + 0.05*AU.beat)/depth;
        col += c*(dens*0.75 + fil*dens*0.6)*(1. - 0.6*dust)*inten;
    }
    // star layers, parallaxed the same way
    for(int L=0; L<3; L++){
        float fL = float(L);
        float z = pow(zoom/1.25, 1./(1. + fL*1.5));
        vec2 p = rot2(spin*0.12/(1. + fL))*uv*z*(16. + fL*13.) + fL*31.;
        vec2 id = floor(p);
        vec2 f = fract(p) - 0.5;
        float h = hash12(id + fL*7.);
        if(h > 0.88){
            vec2 o = (vec2(hash12(id + 3.), hash12(id + 7.)) - 0.5)*0.7;
            float tw = 0.7 + 0.3*sin(iTime*(2. + 3.*h) + h*50.);
            float s = smoothstep(0.09, 0.0, length(f - o))*(h - 0.88)*8.*tw;
            col += mix(vec3(0.7, 0.8, 1.), neon(h*5. + AU.hue*0.2), 0.3)*s*(0.5 + 0.25*(2. - fL));
        }
    }
    // let the core breathe: a soft dark well behind the mandala
    col *= 0.35 + 0.65*smoothstep(0.05, 0.5, length(uv));
    return col;
}

// ------------------------------------------------------------------ centre beam (static parts)
vec3 horizonBar(vec2 uv){
    vec3 col = vec3(0.);
    float ar = iResolution.x/iResolution.y;
    float x = uv.x/ar*0.5 + 0.5;
    float xm = abs(x - 0.5)*2.;
    float y = abs(uv.y);
    if(y > 0.2) return col;
    vec3 pink = mix(vec3(1.0, 0.12, 0.7), vec3(1.0, 0.55, 0.95), AU.beat);
    vec3 hot  = vec3(1.0, 0.75, 1.0);
    float wv = waveAt(iChannel1, 0.5 + 0.5*xm);
    float env = 0.55 + 0.45*smoothstep(1.0, 0.1, xm);
    float amp = (0.018 + 0.07*AU.mid + 0.04*AU.beat)*env;
    float h = abs(wv)*amp;
    col += pink*smoothstep(h + gPx, h - gPx, y)*0.18;                     // filled band (the line itself lives in Buffer C)
    float bins = 96.;
    float bx = fract(xm*bins);
    float sv = specBin(iChannel1, floor(xm*bins)/bins);
    float bh = (0.003 + 0.028*sv*sv)*env*smoothstep(0.04, 0.3, xm);
    float bw = 0.18*gPx*bins*ar*2.;
    float bar = smoothstep(bw + 0.05, bw, abs(bx - 0.5))*smoothstep(bh + gPx, bh - gPx, y);
    col += pink*(0.6 + 0.6*sv)*bar*0.6;
    col += hot*neonLine(y, 0.0011)*(0.9 + 1.2*AU.bass);
    col += pink*exp(-y*90.)*(0.25 + 0.5*AU.beat);
    return col;
}

// ------------------------------------------------------------------ ghost LED loudness meters
float sdRBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
vec3 ledMeters(vec2 uv){
    float ar = iResolution.x/iResolution.y;
    float halfW = 0.5*ar;
    float x = abs(uv.x)/halfW;                     // 0 centre .. 1 frame edge
    const float N = 44.;
    const float x0 = 0.055, span = 0.925;
    float t = (x - x0)/span;
    if(t < 0. || t > 1.) return vec3(0.);
    float idx = floor(t*N);
    float pos = (idx + 0.5)/N;                     // 0 = innermost LED, 1 = loudest (outermost)
    float pitch = span*halfW/N;
    float lx = (fract(t*N) - 0.5)*pitch;
    vec3 col = vec3(0.);
    for(int r=0; r<2; r++){                        // two rows per side of the beam, mirrored up/down
        float yc = r == 0 ? 0.030 : 0.043;
        float ly = abs(uv.y) - yc;
        float hgt = r == 0 ? 0.0048 : 0.0030;
        float sd = sdRBox(vec2(lx, ly), vec2(pitch*0.33, hgt), hgt*0.8);
        float body = smoothstep(gPx, -gPx, sd);
        float halo = exp(-max(sd, 0.)*(r == 0 ? 260. : 340.));
        float lvl = r == 0 ? AU.loud : mix(AU.loud, AU.bass, 0.5);
        float lit = smoothstep(pos - 0.5/N, pos, lvl);
        float pk = r == 0 ? (1. - smoothstep(0.0, 1.0/N, abs(pos - AU.peak))) : 0.;
        vec3 c = neon(0.50 + 0.56*pos + 0.02*sin(iTime*0.3));   // cyan -> green -> gold -> red
        float ghost = 0.045;
        float flick = 0.93 + 0.07*sin(iTime*41. + idx*2.3 + float(r));
        float I = mix(ghost, 1.0, lit)*flick;
        col += c*(body*I*1.15 + halo*I*0.35);
        col += mix(c, vec3(1.), 0.5)*(body*1.4 + halo*0.5)*pk;
    }
    return col*0.85;                               // ghostly: they sit behind the beam, not on top
}

// ------------------------------------------------------------------ oscilloscope wires
vec3 wires(vec2 uv, float loud){
    vec3 col = vec3(0.);
    vec2 q = abs(uv);
    float ar = iResolution.x/iResolution.y;
    for(int i=0; i<3; i++){
        float fi = float(i);
        float cx = 0.30 + 0.17*fi + 0.04*sin(T*0.5 + fi);
        vec2 rad = vec2(0.025 + 0.02*fi + 0.03*AU.mid, 0.08 + 0.12*specBin(iChannel1, 0.15 + fi*0.25) + 0.05*AU.beat);
        vec2 e = (q - vec2(cx, 0.))/rad;
        e.x += 0.25*sin(e.y*3. + T*2. + fi)*AU.high;
        float g = length(e) - 1.;
        float d = g*min(rad.x, rad.y);
        vec3 c = mix(vec3(0.25, 0.3, 1.0), vec3(0.9, 0.2, 1.0), fi*0.5);
        col += c*neonLine(d, 0.0014)*smoothstep(0.45, 0.8, AU.mid)*1.2;
    }
    float k = 1.6 + 1.2*AU.bass;
    float yb = 0.62 - 0.12*AU.beat - 0.1*loud;
    float g = q.y - (yb - k*q.x*q.x*0.6);
    float d = g/sqrt(1. + pow(2.*k*0.6*q.x, 2.));
    col += vec3(0.2, 0.35, 1.0)*neonLine(d, 0.0018)*smoothstep(0.5, 0.85, AU.bass)*1.3*smoothstep(0.9*ar, 0.2, q.x);
    float g2 = q.y - (yb + 0.05 - k*1.6*pow(max(q.x - 0.6, 0.), 2.));
    col += vec3(1.0, 0.2, 0.6)*neonLine(g2*0.8, 0.0018)*0.4*AU.high*step(0.6, q.x);
    return col;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord){
    AU = getAudio(iChannel1, iTime);
    T = AU.t;
    gPx = 1./iResolution.y;
    float loud = smoothstep(0.35, 0.9, AU.bass*0.6 + AU.mid*0.4);
    float zoom = 1.25 - 0.45*loud - 0.06*AU.beat;
    float spin = (AU.spin + 0.05*sin(iTime*0.21))*SPIN*TAU*0.25;
    vec2 uv = fragCoord/iResolution.xy;
    vec2 cuv = (fragCoord - 0.5*iResolution.xy)/iResolution.y;

    vec3 man = texture(iChannel0, uv).rgb;
    vec3 scp = texture(iChannel2, uv).rgb;

    vec3 col = vec3(0.);
#if NEBULA
    vec3 neb = nebula(cuv, zoom, spin);
    float cover = clamp(dot(man + scp, vec3(0.33))*0.6, 0., 0.85);
    col += neb*(1. - cover);
#endif
#if LEDS
    col += ledMeters(cuv);
#endif
    col += man + scp;
    col += horizonBar(cuv) + wires(cuv, loud);

    // bloom from both light buffers' mip chains
    vec3 bl = vec3(0.);
    float ws = 0.;
    for(int i=0; i<6; i++){
        float lod = 1. + float(i);
        float w = 1./(1. + float(i)*0.5);
        bl += (textureLod(iChannel0, uv, lod).rgb + 0.35*textureLod(iChannel2, uv, lod).rgb)*w;
        ws += w;
    }
    bl /= ws;
    col += bl*BLOOM*(0.9 + 0.8*AU.beat);

    // hue-preserving tonemap: compress by the brightest channel so overlaps stay saturated
    float L = max(max(col.r, col.g), col.b);
    col *= (1. - exp(-L*1.25))/max(L, 1e-4);
    col = pow(col, vec3(0.95));
    vec2 cc = uv - 0.5;
    col *= 1. - 0.35*dot(cc, cc)*2.;
    float g = fract(sin(dot(fragCoord + fract(iTime)*vec2(71.3, 19.7), vec2(12.9898, 78.233)))*43758.5453);
    col += (g - 0.5)/255.*2.;
    fragColor = vec4(col, 1.);
}
