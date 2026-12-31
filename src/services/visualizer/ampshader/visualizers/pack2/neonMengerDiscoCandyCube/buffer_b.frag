// https://www.shadertoy.com/view/7fjXDD
#define FFT(a) pow(texelFetch(iChannel0, ivec2(a, 0), 0).x, 5.)
#define SHADERAMP 0
float time;

float getTime() {
    #if SHADERAMP == 1
        return iAmplifiedTime * 0.53;
    #else
        return iTime;
    #endif
}

const float VOXEL_SIZE = 0.25; 
const int MENGER_ITERATIONS = 3;
const float NEON_BRIGHTNESS = 17.0; 
const float NEON_THRESHOLD = 0.795;

float Hash(vec2 p, in float s) {
    vec3 p2 = vec3(p.xy, 27.0 * abs(sin(s)));
    return fract(sin(dot(p2, vec3(27.1, 61.7, 12.4))) * 273758.5453);
}

float sdBox(vec3 p, vec3 b) {
    vec3 d = abs(p) - b;
    return min(max(d.x, max(d.y, d.z)), 0.0) + length(max(d, 0.0));
}

float map(vec3 p) {
    float d = sdBox(p, vec3(2.5));
    float s = 1.0;
    for(int m = 0; m < MENGER_ITERATIONS; m++) {
        vec3 a = mod(p * s, 2.0) - 1.0;
        s *= 3.0;
        vec3 r = abs(1.0 - 3.0 * abs(a));
        float da = max(r.x, r.y);
        float db = max(r.y, r.z);
        float dc = max(r.z, r.x);
        float c = (min(da, min(db, dc)) - 1.0) / s;
        d = max(d, c);
    }
    return d;
}

vec3 getNeonColor(vec3 p, bool isNeon) {
    float id = length(floor(p * 7.0*sin(iTime)*0.5));
    int r = int(mod(id, 4.0));
    vec3 base;
    if(r == 0) base = vec3(0.5, 0.2, 0.8);
    else if(r == 1) base = vec3(0.2, 0.4, 1.0);
    else if(r == 2) base = vec3(0.1, 0.8, 1.0);
    else base = vec3(0.8, 0.2, 0.5);
    return isNeon ? base * NEON_BRIGHTNESS : base;
}
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = (fragCoord - 0.5 * iResolution.xy) / iResolution.y;
    float snd_mul = (.89 + (FFT(1) + FFT(25) + FFT(50) + FFT(75)) / 4.0);
    time = getTime();

    vec2 mouse = iMouse.xy / iResolution.xy;
    float angleX, angleY;
    if(iMouse.z > 0.0) {
        angleX = (mouse.x - 0.5) * 6.28;
        angleY = (mouse.y - 0.5) * 3.14;
    } else {
        angleX = time * 0.2;
        angleY = sin(time * 0.1) * 0.5;
    }
    float cam_zoom = .5 + smoothstep(.5, 2.5, snd_mul) * 1.5;
    vec3 ro = vec3(6.0, 3.0, 7.0);
    ro.yz *= mat2(cos(angleY), sin(angleY), -sin(angleY), cos(angleY));
    ro.xz *= mat2(cos(angleX), sin(angleX), -sin(angleX), cos(angleX));
    mat2 rot = mat2(cos(time*0.2), sin(time*0.2), -sin(time*0.2), cos(time*0.2));
    ro.xz *= rot; ro.yz *= rot;
    vec3 ta = vec3(0, 0, 0);
    vec3 ww = normalize(ta - ro);
    vec3 uu = normalize(cross(ww, vec3(0, 1, 0)));
    vec3 vv = normalize(cross(uu, ww));
    vec3 rd = normalize(uv.x * uu + uv.y * vv + cam_zoom * ww);
  
    vec3 pos = floor(ro / VOXEL_SIZE);
    vec3 rs = sign(rd);
    vec3 rdInv = 1.0 / (abs(rd) + 1e-7);
    vec3 sideDist = (rs * (pos * VOXEL_SIZE - ro) + (rs * 0.5 + 0.5) * VOXEL_SIZE) * rdInv;
    vec3 deltaDist = VOXEL_SIZE * rdInv;
    vec3 mask = vec3(0.0);
    bool hit = false;
    vec3 vPos;

    for(int i = 0; i < 120; i++) {
        vPos = pos * VOXEL_SIZE;
        if(map(vPos) < 0.0) { hit = true; break; }
        mask = step(sideDist.xyz, sideDist.yzx) * step(sideDist.xyz, sideDist.zxy);
        sideDist += mask * deltaDist;
        pos += mask * rs;
        if(length(vPos) > 12.0) break;
    }

    float zoom = 1.01 + max(0.0, snd_mul - 1.0) * 0.05; 
    vec2 uv_bg = (fragCoord / iResolution.xy - 0.5);
    uv_bg /= zoom; // Apply zoom
    vec2 pos_buffer = uv_bg + 0.5;
    
    vec3 backbuffer = texture(iChannel1, pos_buffer).rgb * 0.95;
    
    vec3 finalCol = backbuffer; 

    if(hit) {
        vec3 nor = -mask * rs;
        float light = dot(nor, normalize(vec3(1, 2, 3))) * 0.5 + 0.5;
        float neonRnd = Hash(pos.xz, pos.y);
        bool isNeon = (neonRnd * snd_mul) > NEON_THRESHOLD; 
        
        vec3 color = getNeonColor(vPos, isNeon);
        vec3 voxelCol;

        if(!isNeon) {
            voxelCol = color * light;
            voxelCol *= smoothstep(-1.0, 1.0, map(vPos + nor * 0.1));
        } else {
            float pulse = 1.1 + 0.4 * sin(time * 5.0 + neonRnd * 10.0);
            voxelCol = color * pulse;
        }
        
        vec3 local = abs(fract(vPos / VOXEL_SIZE) - 0.5);
        float edge = smoothstep(0.4, 0.5, max(local.x, max(local.y, local.z)));
        voxelCol *= (isNeon ? 1.2 : 1.0 - edge * 0.4);
        
        // Fog makes distant objects melt into the backbuffer
        float fog = exp(-0.45 * length(ro - vPos));
        finalCol = mix(backbuffer * 0.8, voxelCol, fog);
    }

    // Only kick in when the sound is truly peaking
    float beat = pow(clamp(snd_mul - 1.05, 0.0, 0.26), 2.0);
    
    // Slight flash effect on peaks
    finalCol += backbuffer * beat * 1.6;
    
    // Final Clamp to prevent white-out
    finalCol = clamp(finalCol, 0.0, 1.5);

    fragColor = vec4(finalCol, 1.0);
}