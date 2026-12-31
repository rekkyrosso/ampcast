// https://www.shadertoy.com/view/scd3Rn
// MUTE (not remove/disable) audio in iChannel1.
// DO IT NOW! Then hit ⏮️ and start from the beginning



// Forked from: "Glow Block Spin" by diatribes https://www.shadertoy.com/view/scXXDs
// Thx to diatribes for your great shaders!
// Shader with song "J35 Draken" by Dubmood: https://youtu.be/_ADgP_ATpgc

#define RIBBON_CORE_BRIGHTNESS 85.0
#define RIBBON_BLOOM_BRIGHTNESS 0.035
#define SNARE_ROLL_INTENSITY 0.6    // Scale the final tracking roll angle

#define T iTime*1.8
#define P(z) vec3(32.* cos( (z)*vec2(.02,.01) ) , z)
#define R(a) mat2(cos(a+vec4(0,33,11,0)))
#define N normalize

void mainImage(out vec4 o, vec2 u) {

    float c, i, d, s, l, la, lb;
    float fftA = 0.0;
    float fftB = 0.0;
    vec3 pA, pB;

    vec3  q,
          p = iResolution,
          ro = P(T*2e1),
          Z = N(P(T*2e1+2.) - ro ),
          X = N(vec3(Z.z, 0, -Z));
          
    // Fetch persistent snare camera roll
    // Read pixel (0,0) from Buffer A
    float dynamicRoll = texture(iChannel0, vec2(0.5) / p.xy).r;
    float rollAngle = dynamicRoll * SNARE_ROLL_INTENSITY;
    
    vec3 D = N(vec3(u = (u+u-p.xy)/p.y, .6) * mat3(-X, cross(X, Z), Z));

    D.xz *= R(T/4.5);
    
    // Apply smooth tracking roll 
    D.xy *= R(rollAngle);
    
    o = vec4(0.0);
    vec4 ribbonGlow = vec4(0.0);
    
    for(i = 0.0; i++<1e2;
        q = abs(q),
        d += s = min(l*.8, max(.7*s, .7*min(3e1-q.x-q.y, 6.5-q.y/2.))),
        
        ribbonGlow += (RIBBON_CORE_BRIGHTNESS*vec4(8.0, 1.5, 2.5, 0) / max(la*la, 0.005)) * (0.15 + fftA)
                    + (RIBBON_CORE_BRIGHTNESS*vec4(1.0, 3.5, 9.0, 0) / max(lb*lb, 0.005)) * (0.15 + fftB),
                    
        o += 0.4/max(s, .01)
    )
        for(p = ro + D*d,
            p.xy -= P(p.z).xy,
            q = p,
            
            fftA = texture(iChannel1, vec2(fract(p.z * 0.005), 0.25)).r,
            fftB = texture(iChannel1, vec2(fract(p.z * 0.003 + 0.5), 0.25)).r,
        
            pA = p, pB = p,
            pA.y += fftA * 2.5 * sin(p.z * 0.5),
            pB.y -= fftB * 2.5 * cos(p.z * 0.5),

            la = length(pA.xy + sin(cos(pA.z/16.)*2. + vec2(0,1.57))*6.) - 0.15,
            lb = length(pB.xy + sin(cos(pB.z/32.)*2. - vec2(0,1.57))*6.) - 0.15,
            
            l = min(abs(la), abs(lb)),
            c = 4e1, s = 0.; c > 1.; c *= .4
        )
            p = abs(fract(p/c)*c - c/2.),
            s =  max(s, min(p.x, min(p.y, p.z))-c/6.5),
            p = q;

    o += 1.2e2 * abs(vec4(4, 1.2, 0.8, 0) / dot(cos(p.z/1e1+p/2e1), vec3(1)));
    o += 0.8e2 * abs(vec4(0.5, 1.2, d/6., 0) / dot(cos(p.z/2e1+p/3e1), vec3(1)));

    o = tanh(o/2.5e4);

    float finalRefA = length(pA.xy + sin(cos(pA.z/16.)*2. + vec2(0,1.57))*6.) - 0.15;
    float finalRefB = length(pB.xy + sin(cos(pB.z/32.)*2. - vec2(0,1.57))*6.) - 0.15;
    float reflectMaskA = 1.0 / (0.008 + finalRefA * finalRefA);
    float reflectMaskB = 1.0 / (0.008 + finalRefB * finalRefB);

    o += tanh(ribbonGlow / 1.5e3);
    o += (vec4(1.0, 0.2, 0.4, 1.0) * reflectMaskA * RIBBON_BLOOM_BRIGHTNESS) * (0.5 + fftA);
    o += (vec4(0.2, 0.5, 1.0, 1.0) * reflectMaskB * RIBBON_BLOOM_BRIGHTNESS) * (0.5 + fftB);
}