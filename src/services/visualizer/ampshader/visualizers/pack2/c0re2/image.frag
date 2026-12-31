// https://www.shadertoy.com/view/scScRt
    /**
    * c0re
    * by spleennooname <https://github.com/spleennooname>
    *
    * shadertoy port of https://www.instagram.com/p/C6lfpyltf9n/
    *
    * License: Creative Commons (CC BY-NC-ND 4.0)
    */

    #define AA 1                 // 0 = off
    #define AA_THRESHOLD .05     // lower = more pixels supersampled
    #define STEPS 64             // march steps. fewer = faster, the far rods start to break up
    #define MAX_DIST 50.
    #define GLOW_GAIN 1.0e-1       // gold haze. under 1e-1 you barely see it, at 4e-1 it floods the screen once the fold opens
    #define BREATH .4            // how much the glow swells and fades, period ~42 s. 0 = steady, 1 = fades out completely
    #define PULSE .1             //how far the audio level pushes the box fold. 0 = frozen shape
    #define KICK 1.5              // how much a bass hit adds to the level in that push. 0 = no hits, higher = harder jolt on each kick
    #define ORBIT .2             // camera turns per second
    #define ROLL .5              // camera roll, rad per second
    #define OPACITY 1.           // 1. = solid (with the dot), black metal wants it. Lower lets the next layer show through, and costs a second march
    #define FOG .5               // fog density per unit of distance past FOG_START. 0 = off
    #define FOG_START 18.        // the camera sits ~21 from the centre, the rods span roughly 18 to 24
    #define TONE_GAIN 1.5        // exposure before the tanh. higher = brighter, flatter highlights

    #define TAU 6.28318531
    // colours are display values, no sRGB encode. the halo goes past 1 and the final tanh brings it back
    #define BLOCK vec3(.02,.022,.03)      // rods, near black: nearly all the look is reflection
    #define REFL .4                       // reflectance head-on. Higher = more chrome, lower = more lacquer
    #define KEY vec3(1,.84,.64)           // key light, warm
    #define FILL vec3(.34,.52,1)          // ambient, cold, so the shadows go blue
    #define HALO vec3(1,.68,.25)          // rim light in the environment reflection, gold (not the glow, that is GLOW)
    #define GLOW vec3(1,.6,.15)           // glow around the rods, 
    #define BG_CENTER vec3(.35,.39,.45)     // background
    #define BG_CORNER vec3(.04,.015,.08)  // ... to deep purple-black at the corners
    #define LIGHT normalize(vec3(-.4, .7, -.6))

    mat3 M;

    vec3 audio; // x = level, y = bass hit, z = wob
    // map() adds to it on every call. pixel() copies it right after the view march,
    // so the normal, ao and shadow calls don't count
    float glow;

    // rotation about an axis, Rodrigues' formula
    mat3 rotate3D(float an, vec3 ax) {
        vec3 a = normalize(ax);
        float s = sin(an), c = cos(an);
        // cos on the diagonal, the axis' outer product, sin times the cross product matrix of the axis
        return mat3(c) + (1. - c) * outerProduct(a, a) + s * mat3(0, a.z, -a.y, -a.z, 0, a.x, a.y, -a.x, 0);
    }

    // iq's round cone (iquilezles.org/articles/distfunctions). Only the halo reads it, the distance doesn't
    float sdRoundCone(vec3 p, float r1, float r2, float h) {
        vec2 q = vec2(length(p.xz), p.y);
        float b = (r1 - r2) / h, a = sqrt(1. - b * b), k = dot(q, vec2(-b, a));
        //if (k < 0.) return length(q) - r1;
         // not part of iq's cone: the halo below the base slowly breathes,
        if (k < 0.) return length(q) - r1 + 2. * sin(iTime * .10);
        if (k > a * h) return length(q - vec2(0, h)) - r2;
        return dot(q, vec2(a, b)) - r1;
    }

    // sorts the axes so x >= y >= z. 
    // There's no scale by 3 and no cross cut here, so no sponge comes out of it
    void sortFold(inout vec3 z) {
        if (z.x < z.y) z.xy = z.yx;
        if (z.x < z.z) z.xz = z.zx;
        if (z.y < z.z) z.yz = z.zy;
    }

    // Tom Lowe's Mandelbox box fold. The audio moves it: PULSE * (level + KICK * bass hit), plus wob (bass - treble, tiny)
    void boxFold(inout vec3 z) {
        z = clamp(z, -.5, .5) * 2. + PULSE * (audio.x + KICK * audio.y) + audio.z - z;
    }

    // 5 folds, then a thin rod. The result is only a bound on the distance
    float map(vec3 p) {
        // min(0, iFrame): without it the compiler unrolls this loop into every map() call
        for (int i = 0; i < 5 + min(0, iFrame); i++) {
            p = abs(p);
            sortFold(p);
            boxFold(p);
            p.x -= .2;
            p *= M;
            // the halo reads the cone after the 4th fold
            if (i == 3) {
                float d = sdRoundCone(p, 1.6, .1, 1.6);
                glow += GLOW_GAIN / (.01 + d * d * 22.);
            }
        }
        vec3 q = abs(p) - vec3(1, .2, .2);
        return max(max(q.x, q.y), q.z);
    }

    // tetrahedron gradient, iq (iquilezles.org/articles/normalsSDF). A flat spot of the fold gives a zero gradient, hence the max()
    vec3 normal(vec3 p) {
        vec2 e = vec2(1, -1) * .0005;
        vec3 g = e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) +
                e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx);
        return g / max(length(g), 1e-6);
    }

    // distance to the hit, -1 on a miss. Starts at t
    float march(vec3 ro, vec3 rd, float t) {
        for (int i = 0; i < STEPS; i++) {
            float d = map(ro + rd * t);
            if (d < .005 * t) break;
            t += d;
            // out here, not before the next map(): a miss would pay one more call for nothing
            if (t > MAX_DIST) break;
        }
        return t > MAX_DIST ? -1. : t;
    }

    // iq's soft shadow, the cheap min(8h/t) version from his Raymarching Primitives (shadertoy.com/view/Xds3zN)
    float softshadow(vec3 ro, vec3 rd, float mint, float tmax) {
        float res = 1., t = mint;
        for (int i = 0; i < 16; i++) {
            float h = map(ro + rd * t);
            res = min(res, 8. * h / t);
            t += clamp(h, .02, .1);
            if (h < .001 || t > tmax) break;
        }
        return clamp(res, 0., 1.);
    }

    // iq's ao, same shader as above
    float ao(vec3 p, vec3 n) {
        float occ = 0., sca = 1.;
        for (int i = 0; i < 6; i++) {
            float h = .01 + .03 * float(i);
            occ -= (map(p + n * h) - h) * sca;
            sca *= .95;
        }
        return clamp(1. - 3. * occ, 0., 1.);
    }

    // fake studio around the object, read along the reflected ray: dark gradient, a gold rim light
    // opposite the key and a bright strip that wraps the horizon
    vec3 env(vec3 r) {
        vec3 c = mix(BG_CORNER, BG_CENTER, smoothstep(-.6, .8, r.y)) * 1.5;
        c += HALO * pow(max(dot(r, normalize(vec3(-LIGHT.x, .15, -LIGHT.z))), 0.), 12.) * 1.6;
        // squared by hand: pow() is undefined for a negative base
        float y = (r.y - .3) * 9.;
        c += exp(-y * y) *smoothstep(-.3, .5, sin(r.x * 4. + r.z * 2.)) * vec3(.9, .95, 1);
        return c;
    }

    // environment reflected with a Schlick fresnel, ao darkens the reflection in the crevices
    vec3 shade(vec3 p, vec3 rd) {
        vec3 n = normal(p), r = reflect(rd, n), l = LIGHT;
        
        float occ = ao(p, n),
            dif = clamp(dot(n, l), 0., 1.),
            fre = pow(1. - clamp(-dot(n, rd), 0., 1.), 5.),
            spe = pow(clamp(dot(r, l), 0., 1.), 80.);
        // a face turned away from the light is dark anyway: don't march its shadow
        if (dif > 0.) dif *= softshadow(p, l, .02, 2.5);

        return BLOCK * (.6 * dif * KEY + occ * .1 * FILL)
            + mix(REFL, 1., fre) * env(r) * occ
            + 2. * spe * dif * KEY;
    }

    // layer behind the first hit: a normal, diffuse and a flat reflection, no ao or shadow. The ray can leave
    // the surface from inside, so the normal is flipped toward the camera
    vec3 shadeBack(vec3 p, vec3 rd) {
        vec3 n = normal(p);
        n = dot(n, rd) > 0. ? -n : n;
        return BLOCK * (.6 * clamp(dot(n, LIGHT), 0., 1.) * KEY + .1 * FILL) + REFL * env(reflect(rd, n));
    }

    // fades toward the background colour with distance
    vec3 fog(vec3 c, vec3 bg, float t) {
        return mix(c, bg, 1. - exp(-FOG * max(t - FOG_START, 0.)));
    }

    // one camera sample, halo on top
    vec3 pixel(vec2 fc) {
        vec2 uv = (2. * fc - iResolution.xy) / iResolution.y;
        vec3 ro = vec3(-5, .5, -8) * 2.2 * rotate3D(iTime * ORBIT * TAU, vec3(0, 1, 0)),
            cw = normalize(-ro),
            cu = cross(cw, vec3(sin(iTime * ROLL), cos(iTime * ROLL), 0));
        // now and then the roll axis lines up with the view direction. Level the camera for that instant
        if (dot(cu, cu) < 1e-6) cu = cross(cw, vec3(0, 1, 0));
        cu = normalize(cu);
        vec3 rd = mat3(cu, cross(cu, cw), cw) * normalize(vec3(uv, 2));
        glow = 0.;
        float t = march(ro, rd, 1e-3), g = glow;
        // miss: radial gradient
        vec3 bg = mix(BG_CENTER, BG_CORNER, smoothstep(0., 1., 1.6 * length((fc - .5 * iResolution.xy) / iResolution.x))),
            col = bg;
        if (t > 0.) {
            col = fog(shade(ro + t * rd, rd), bg, t);
            // second layer: start just past the hit tolerance (.005 * t) and march again
            if (OPACITY < 1.) {
                float t2 = march(ro, rd, 1.02 * t);
                vec3 back = t2 > 0. ? fog(shadeBack(ro + t2 * rd, rd), bg, t2) : bg;
                col = mix(back, col, OPACITY);
            }
        }
        // g is compressed (never past 2), so the glow stays gold instead of burning to flat white
        return clamp(col, 0., 1.) + g / (1. + .5 * g) * GLOW * (1. + BREATH * sin(iTime * .15));
    }

    // 4 samples: col, already taken at the pixel centre U, and 3 more on a triangle around it
    vec3 ssample(vec3 col, vec2 U) {
        vec2 o = vec2(.375, .125);
        // the iFrame term stops the compiler unrolling the whole scene 3 times
        for (int i = 0; i < 3 + min(0, iFrame); i++, o = mat2(-.5, .866, -.866, -.5) * o)
            col += pixel(U + o);
        return col * .25;
    }

    // adaptive AA: supersample only where fwidth sees an edge (the halo counts too).
    // col is the sample at the pixel centre U
    vec3 aa(vec3 col, vec2 U) {
    #if AA
        vec3 w = fwidth(col);
        return max(max(w.r, w.g), w.b) > AA_THRESHOLD ? ssample(col, U) : col;
    #else
        return col;
    #endif
    }

    // +-half an 8-bit step of noise against banding in the gradient, to be added after the tonemap
    // pcg2d, one round (Jarzynski & Olano, "Hash Functions for GPU Rendering", JCGT 2020). A sine hash looks different on every GPU
    float dither(vec2 U) {
        uvec2 u = uvec2(U) * 1664525u + 1013904223u;
        u.x += u.y * 1664525u; u.y += u.x * 1664525u;
        u ^= u >> 16u;
        return (float(u.x >> 8u) / 16777216. - .5) / 255.;
    }

    void mainImage(out vec4 O, vec2 U) {
        // from Buffer A: level, bass, treble (each over its running peak, 0..1), fold phase (in turns),
        // and in the next pixel the bass hit (0..1)
        vec4 au = texelFetch(iChannel0, ivec2(0), 0);
        audio = vec3(au.x, texelFetch(iChannel0, ivec2(1, 0), 0).x, .01 * (au.y - au.z));
        // .97: slight shrink per fold. Above 1 the march punches holes
        M = rotate3D(au.w * TAU, vec3(1, 1, 0)) * rotate3D(-au.w * TAU, vec3(0, 1, 1)) * 0.97;

        vec3 col = aa(pixel(U), U);
        O = vec4(tanh(col * TONE_GAIN), 1);
        O.rgb += dither(U);
    }
