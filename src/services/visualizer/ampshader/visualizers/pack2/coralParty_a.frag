// https://www.shadertoy.com/view/7f3XWS
#define MAX_STEPS 180
#define SURF_DIST 0.002
#define MAX_DIST 18.0

// Audio reactivity gain. The coral glow scales with this; raise for a
// stronger pulse, set to 0.0 to disable the effect entirely.
#define AUDIO_GAIN   1.0
#define BASS_GAIN    2.2
#define MID_GAIN     1.8
#define TREBLE_GAIN  3.0
#define time iTime*.3
float bass, mid, treb;
// Snare-driven camera roll (adapted from scd3Rn). The roll value is produced
// by the dedicated snare feedback buffer (read via iChannel1) and added to
// the camera roll here. Scale the final tracking tilt with this.
#define SNARE_ROLL_INTENSITY 0.3

mat2 rot(float a) { float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }

float hash(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 19.19);
    return fract((p.x + p.y) * p.z);
}

float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
                   mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                   mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}

float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

// --- Audio -----------------------------------------------------------------
// Shadertoy sound texture: 512x2, row 0 (y = 0.0) holds the FFT magnitude,
// x in [0,1] maps low->high frequency. Sampling returns 0 when no audio
// input is bound, so the shader degrades gracefully without audio.
float audioFFT(float f) {
    return texture(iChannel0, vec2(clamp(f, 0.0, 1.0), 0.0)).x;
}

float audioBass() {
    return (audioFFT(0.02) + audioFFT(0.04) + audioFFT(0.07) + audioFFT(0.10)) * 0.25;
}
float audioMid() {
    return (audioFFT(0.16) + audioFFT(0.24) + audioFFT(0.34)) * 0.3333;
}
float audioTreble() {
    return (audioFFT(0.50) + audioFFT(0.70) + audioFFT(0.90)) * 0.3333;
}

// Sampled once per pixel and threaded through the raymarcher so the coral
// glow stays stable across march steps. Returns (bass, mid, treble) * gain.
vec3 audioLevels() {
    return vec3(audioBass(), audioMid(), audioTreble()) * AUDIO_GAIN;
}

float sdFish(vec3 p, float id) {
    float tailWiggle = sin(p.z * 12.0 - time * 12.0 + id) * 0.05 * smoothstep(0.1, -0.3, p.z);
    p.x += tailWiggle;

    float taper = smoothstep(-0.35, 0.2, p.z);
    vec3 bp = p;
    bp.xy /= (0.45 + 0.55 * taper);
    float body = (length(bp * vec3(2.2, 1.7, 1.1)) - 0.22) * 0.5;

    vec3 dp = p - vec3(0.0, 0.11, -0.02);
    float dorsal = max(abs(dp.x) - 0.005, length(dp.yz * vec2(1.1, 2.8)) - 0.08);

    vec3 tp = p - vec3(0.0, 0.0, -0.22);
    float tail = max(abs(tp.x) - 0.004, length(vec2(tp.y * 0.9, tp.z * 2.2)) - 0.075);

    vec3 pp = vec3(abs(p.x) - 0.09, p.y + 0.02, p.z - 0.01);
    pp.xy *= rot(0.6);
    float pectoral = max(abs(pp.z) - 0.005, length(pp.xy * vec2(1.2, 2.0)) - 0.07);

    float d = smin(body, dorsal, 0.03);
    d = smin(d, tail, 0.025);
    d = smin(d, pectoral, 0.02);
    
    vec3 mp = p - vec3(0.0, -0.02, 0.195);
    float mouth = length(mp * vec3(1.5, 3.0, 1.0)) - 0.015;
    d = max(d, -mouth);

    return d * 0.5;
}

float mapFishSchool(vec3 p) {
    float d = 1e5;
    for(int i = 0; i < 4; i++) {
        float fi = float(i);
        float speed = 0.45 + fi * 0.08;
        float angle = time * speed + fi * 1.57;
        
        vec3 fishPos = vec3(
            sin(angle) * (2.7 + 0.3 * sin(time + fi)),
            sin(time * 0.7 + fi * 2.1) * 0.85,
            cos(angle) * (2.7 + 0.3 * cos(time + fi))
        );
        
        vec3 q = p - fishPos;
        q.xz *= rot(-angle - 1.57);
        d = min(d, sdFish(q, fi));
    }
    return d;
}

vec3 getFishLocalPos(vec3 p) {
    float minDist = 1e5;
    vec3 localQ = vec3(0.0);
    
    for(int i = 0; i < 4; i++) {
        float fi = float(i);
        float speed = 0.45 + fi * 0.08;
        float angle = time * speed + fi * 1.57;
        
        vec3 fishPos = vec3(
            sin(angle) * (2.7 + 0.3 * sin(time + fi)),
            sin(time * 0.7 + fi * 2.1) * 0.85,
            cos(angle) * (2.7 + 0.3 * cos(time + fi))
        );
        
        vec3 q = p - fishPos;
        q.xz *= rot(-angle - 1.57);
        float d = sdFish(q, fi);
        
        if(d < minDist) {
            minDist = d;
            localQ = q;
        }
    }
    return localQ;
}

vec2 map(vec3 p) {
    vec3 q = p;
    q.xz *= rot(q.y * 0.2 + time * 0.1);
    
    float bounds = length(q.xz) - (1.3 - 0.3 * cos(q.y * 1.5));
    float web1 = abs(dot(sin(q * 4.0), cos(q.zxy * 4.0))) / 4.0 - 0.12; 
    float web2 = abs(dot(sin(q * 9.0), cos(q.zxy * 9.0))) / 9.0 - 0.04;
    float bumps = dot(sin(q * 30.0), cos(q.zxy * 30.0)) / 30.0;
    
    float dCoral = max(bounds, web1);
    dCoral = max(dCoral, web2);
    dCoral = (dCoral - bumps * 0.15) * 0.4;
    
    float dFish = mapFishSchool(p);
    
    if (dCoral < dFish) {
        return vec2(dCoral, 1.0); 
    } else {
        return vec2(dFish, 2.0);  
    }
}

vec3 getNormal(vec3 p) {
    vec2 e = vec2(0.003, -0.003);
    return normalize(
        e.xyy * map(p + e.xyy).x + 
        e.yyx * map(p + e.yyx).x + 
        e.yxy * map(p + e.yxy).x + 
        e.xxx * map(p + e.xxx).x
    );
}

mat3 setCamera(vec3 ro, vec3 ta, float cr) {
    vec3 cw = normalize(ta - ro); 
    vec3 cp = vec3(sin(cr), cos(cr), 0.0); 
    vec3 cu = normalize(cross(cw, cp)); 
    vec3 cv = cross(cu, cw); 
    return mat3(cu, cv, cw);
}

float coralBump(vec3 p) {
    vec3 q = p * 80.0; 
    return dot(sin(q), cos(q.zxy));
}

vec3 neonPalette(float t)
{
    vec3 a = vec3(0.5, 0.5, 0.5);
    vec3 b = vec3(0.5, 0.5, 0.5);
    vec3 c = vec3(1.0, 1.0, 1.0);
    vec3 d = vec3(0.67, 0.80, 0.10);
    return a + b * cos(6.28318 * (c * t + d));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    
    float orbitAngle = time * 0.42; 
    float camDist = 4.1 + 0.7 * sin(time * 0.33) + 0.35 * cos(time * 0.71); 
    float camHeight = 0.9 * sin(time * 0.27) + 0.4 * cos(time * 0.53);
    
    vec3 ro = vec3(sin(orbitAngle) * camDist, camHeight, cos(orbitAngle) * camDist);
    vec3 ta = vec3(
        0.65 * sin(time * 0.38) + 0.25 * cos(time * 0.83), 
        0.85 * cos(time * 0.29) + 0.35 * sin(time * 0.62), 
        0.40 * sin(time * 0.45)                            
    );
    float roll = 0.12 * sin(time * 0.22) + 0.05 * cos(time * 0.47);

    // Snare-driven tracking roll (adapted from scd3Rn). The dedicated snare
    // feedback buffer stores a persistent, decaying, alternating-direction
    // roll at pixel (0,0); read it back and add it to the camera roll for
    // the same smooth tracking tilt on snare hits.
    float dynamicRoll = texture(iChannel1, vec2(0.5) / iResolution.xy).r;
    roll += dynamicRoll * SNARE_ROLL_INTENSITY;

    mat3 ca = setCamera(ro, ta, roll);
    vec3 rd = ca * normalize(vec3(uv, 1.8));
    vec3 backLightDir = ca * normalize(vec3(0.0, 0.15, 1.0));
    
    float t = 0.0;
    vec2 res = vec2(0.0);
    float volumeGlow = -1.0;
    float beamGlow = -1.0;

    // Audio levels: x = bass, y = mid, z = treble. Sampled once per pixel.
    vec3 audio = audioLevels();
    bass = audio.x;
    mid  = audio.y;
    treb = audio.z;

    for(int i = 0; i < MAX_STEPS; i++) {
        vec3 p = ro + rd * t;
        res = map(p);
        float d = res.x;

        // Volumetric fog breathes with the bass for a scene-wide pulse.
        volumeGlow += (dynamicRoll+0.012 + 0.020 * bass) / (1.0 + d * d * 15.0);

        float shadow = smoothstep(0.005, 0.08, map(p + backLightDir * 0.4).x);
        vec3 beamP = p * vec3(1.6, 0.8, 1.6) + vec3(time * 0.1, -time * 0.35, time * 0.15);
        float rayNoise = pow(noise(beamP), 2.2) * (0.85 + 0.15 * sin(time * 2.5 + p.y * 2.0));

        // Light shafts intensify with mid frequencies.
        beamGlow += shadow * rayNoise * (0.05 + 0.06 * mid) * (1.0 - smoothstep(0.0, 10.0, t));

        if(d < SURF_DIST || t > MAX_DIST) break;
        t += d;
    }
    
    float voidGlow = pow(max(dot(rd, backLightDir), 0.0), 1.5);
    vec3 bgCol = mix(vec3(0.01, 0.02, 0.05), vec3(0.0, 0.35, 0.75), voidGlow * 0.85);
    vec3 col = bgCol;
    
    if(t < MAX_DIST) {
        vec3 p = ro + rd * t;
        vec3 n = getNormal(p);
        vec3 lightDir = ca * normalize(vec3(0.8, 1.0, -0.5)); 
        
        float ao = clamp(map(p + n * 0.2).x / 0.2, 0.0, 1.0);
        ao = ao * 0.8 + 0.2; 
        
        if (res.y < 1.5) {
            vec2 e2 = vec2(0.005, 0.0);
            vec3 bumpGrad = vec3(
                coralBump(p + e2.xyy) - coralBump(p - e2.xyy),
                coralBump(p + e2.yxy) - coralBump(p - e2.yxy),
                coralBump(p + e2.yyx) - coralBump(p - e2.yyx)
            );
            
            vec3 bn = normalize(n - bumpGrad * 0.015);
            vec3 albedo = 0.5 + 0.5 * cos(time * 0.4 + p.y * 1.5 + p.z * 0.5 + vec3(0.0, 2.0, 4.0));

            float dif = max(dot(bn, lightDir), 0.0) * 1.3;
            vec3 ambCol = albedo * 0.2;
            vec3 difCol = albedo * dif;

            vec3 halfVector = normalize(lightDir - rd);
            float spec = pow(max(dot(bn, halfVector), 0.0), 32.0);
            vec3 specCol = vec3(1.0, 0.8, 1.0) * spec * 2.0;

            float rim = 1.0 - max(dot(bn, -rd), 0.0);
            rim = smoothstep(0.5, 1.0, rim);
            vec3 rimCol = vec3(1.0, 0.2, 0.8) * rim * 1.5;

            float sss = smoothstep(0.0, 0.3, map(p + backLightDir * 0.3).x);
            vec3 sssCol = vec3(0.9, 0.1, 0.6) * sss * max(dot(bn, -backLightDir), 0.0);

            vec3 ref = reflect(rd, bn);
            float refVoidGlow = pow(max(dot(ref, backLightDir), 0.0), 2.2);
            vec3 cheapReflectCol = mix(vec3(0.02, 0.05, 0.15), vec3(0.0, 0.85, 1.0), refVoidGlow);
            float fresnel = pow(1.0 - max(dot(bn, -rd), 0.0), 3.0);
            vec3 reflectionTerm = cheapReflectCol * (fresnel * 0.75 + 0.25) * 0.5;

            // --- Audio-reactive coral glow ---------------------------------
            // Spatial mask so the glow ripples across the reef instead of a
            // flat screen-wide flash. Deeper crevices (lower ao) glow more,
            // like bioluminescent coral lighting up with the beat.
            float crevice  = 1.0 - ao;
            float ripple   = 0.5 + 0.5 * sin(p.y * 3.0 + p.z * 2.0 + time * 1.5);
            float glowMask = crevice * (0.4 + 0.6 * ripple);

            // Bass  -> broad emissive pulse, tinted toward the coral albedo.
            // Mid   -> neon rim/fresnel flare along edges.
            // Treble-> tight specular sparkle on the bumps.
            rimCol         *= 1.0 + mid  * MID_GAIN    * glowMask;
            specCol        *= .40 + treb * TREBLE_GAIN * ripple;
            sssCol         *= 1.0 + bass * 0.8;            // subsurface blooms on bass
            reflectionTerm *= 1.0 + mid  * 0.5;
            vec3 bassGlow   = (albedo + vec3(0.25, 0.05, 0.45)) * bass * BASS_GAIN * glowMask;

            col = (difCol + ambCol + rimCol) * ao + (specCol * ao) + sssCol + reflectionTerm;
            col += bassGlow;                                  // emissive beat pulse
            //col *=(1.5*neonPalette(.15+(sin(time/6.)*.25)+(bass+mid+treb)/3.));
            col += rimCol * mid * MID_GAIN * glowMask * 0.5;  // extra neon edge flare
            
        } else {
            vec3 localQ = getFishLocalPos(p);
            
            vec3 orange = vec3(0.95, 0.42, 0.05);
            vec3 white = vec3(0.92, 0.92, 0.95);
            vec3 blackBorder = vec3(0.08, 0.08, 0.10);
            
            float stripe1 = smoothstep(0.03, 0.015, abs(localQ.z - 0.02));
            float stripe2 = smoothstep(0.025, 0.012, abs(localQ.z + 0.08));
            float stripeMask = clamp(stripe1 + stripe2, 0.0, 1.0);
            
            float stripeBorder1 = smoothstep(0.045, 0.03, abs(localQ.z - 0.02));
            float stripeBorder2 = smoothstep(0.04, 0.025, abs(localQ.z + 0.08));
            float borderMask = clamp(stripeBorder1 + stripeBorder2, 0.0, 1.0);
            
            vec3 albedo = mix(orange, blackBorder, borderMask);
            albedo = mix(albedo, white, stripeMask);
            
            vec2 eyeUV = vec2(localQ.z - 0.145, localQ.y - 0.008);
            float eyeDist = length(eyeUV);
            
            if (eyeDist < 0.025 && abs(localQ.x) > 0.03) {
                albedo = vec3(0.95, 0.95, 0.98);
                // HERE
                //albedo = neonPalette(bass+mid+treb+(.3+sin(time/8.)));
                
                if (length(eyeUV - vec2(0.008, 0.0)) < 0.012) {
                    albedo = vec3(0.01, 0.01, 0.02);
                }
                
                if (length(eyeUV - vec2(0.012, 0.006)) < 0.004) {
                    albedo = vec3(1.0);
                }
            }
            
            /*
            if (eyeDist < 0.025 && abs(localQ.x) > 0.03) {
                // Base eye sclera (white/dim backdrop)
                //albedo = vec3(0.1, 0.1, 0.15);
                albedo = vec3(1.000,1.000,1.000);
                // --- Audio-reactive Iris / Rings ---
                // Distance relative to the eye radius for concentric rings
                float r = eyeDist / 0.025;
                
                // Pulsing ring effect driven by treble and bass
                float ringFreq = 15.0 - (bass * 5.0);
                float ring = sin(r * ringFreq - iTime * 4.0 + (treb * 10.0));
                ring = smoothstep(0.2, 0.8, abs(ring)); // Sharpen the ring lines
                
                // Neon color shifting based on audio levels and position
                float colorPhase = r * 2.0 - iTime * 0.5 + (bass + mid);
                vec3 irisColor = neonPalette(colorPhase);
                
                // Intensity burst on peaks (treble/mid)
                float pulse = 0.5 + 0.5 * sin(iTime * 10.0) * treb;
                albedo = mix(albedo, irisColor, (1.0 - ring) * (0.6 + 0.4 * pulse));
                
                // Glowing pupil in the center
                if (length(eyeUV - vec2(0.008, 0.0)) < 0.012 + (bass * 0.004)) {
                    // Pupil pulses slightly with bass
                    albedo = vec3(0.01, 0.01, 0.02);
                    
                    // Add a tiny audio-reactive core glow inside the pupil
                    float coreGlow = smoothstep(0.006, 0.0, length(eyeUV - vec2(0.008, 0.0)));
                    albedo += neonPalette(iTime * 2.0) * coreGlow * bass * 2.0;
                }
                
                // Eye specular highlight (sparkle)
                if (length(eyeUV - vec2(0.012, 0.006)) < 0.004) {
                    albedo = vec3(1.0) * (1.0 + treb * 2.0); // Brightens with treble
                }
            }
            */
            
            vec3 mp = localQ - vec3(0.0, -0.02, 0.195);
            if (length(mp * vec3(1.5, 3.0, 1.0)) < 0.018) {
                albedo = vec3(0.05, 0.01, 0.01); 
            }
            
            float dif = max(dot(n, lightDir), 0.0) * 1.2 + 0.2;
            vec3 halfVector = normalize(lightDir - rd); 
            float spec = pow(max(dot(n, halfVector), 0.0), 32.0);
            
            vec3 ref = reflect(rd, n);
            float refVoidGlow = pow(max(dot(ref, backLightDir), 0.0), 2.2);
            vec3 envReflect = mix(vec3(0.02, 0.05, 0.15), vec3(0.0, 0.85, 1.0), refVoidGlow+treb*3.);
            
            float fresnel = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
            
            vec3 reflection = envReflect * (fresnel * 0.8 + 0.2) * (0.6); 
            //reflection=neonPalette(refVoidGlow+fresnel+bass+mid+treb+(.1+sin(time/4.)/4.));
            col = albedo * dif + vec3(1.0) * spec * 0.7 + reflection;
        }
    }
    
    float fogAmt = 1.0 - exp(-max(t - 2.5, 0.0) * 0.15);
    col = mix(col, bgCol, fogAmt);
    col += vec3(0.0, 0.3, 0.7) * volumeGlow * 0.3;
    col += vec3(0.1, 0.65, 1.0) * beamGlow;
    
    fragColor = vec4(col, 1.0);
}