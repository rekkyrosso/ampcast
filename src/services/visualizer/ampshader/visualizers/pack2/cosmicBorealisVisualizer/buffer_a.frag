// https://www.shadertoy.com/view/w3S3zt
// Cosmic Borealis visualizer v1.1 by Orblivius
// Released: April 11, 2025
// NEW: Optimizations
//
// GitHub: https://github.com/mewza/
// Email: subband@protonmail.com
// :. I <3 3D gfx and DSP audio coding .:
// Sources used: https://shadertoy.com/view/wlfcR2
//               https://shadertoy.com/view/XdjyRm
//               https://shadertoy.com/view/ldycW3

// LICENSE: Free for freeware projects

#define SCALE  2.0
#define PI 3.14159265
#define EPSILON 0.001
#define RADIUS 2.4
#define NUM 100
#define CUBESIZE vec3(.025)

#define MAX_ITER 40.

const float maxT = 20.0;
const float lightAttenuation = 1.;

// Precalculated values
float sinTime;
float cosTime;

#define luma(color) dot(color, vec3(0.299, 0.587, 0.114))

mat3 setCamera(in vec3 ro, in vec3 ta, float cr) {
    vec3 cw = normalize(ta-ro);
    vec3 cp = vec3(sin(cr), cos(cr), 0.0);
    vec3 cu = normalize(cross(cw, cp));
    vec3 cv = normalize(cross(cu, cw));
    return mat3(cu, cv, cw);
}

float vmax(vec3 v) {
    return max(max(v.x, v.y), v.z);
}

float fB(vec3 p, vec3 b) {
    vec3 d = abs(p) - b;
    return length(max(d, vec3(0))) + min(max(d.x, max(d.y, d.z)), 0.0);
}

float pModPolar(inout vec2 p, float repetitions) {
    float angle = 2.*PI/repetitions;
    float a = atan(p.y, p.x) + angle/2.;
    float r = length(p);
    float c = floor(a/angle);
    a = mod(a, angle) - angle/2.;
    p = vec2(cos(a), sin(a))*r;
    
    if (abs(c) >= (repetitions/2.)) c = abs(c);
    return c;
}

// Original frequency lookup - kept as in original
float getFreq(float index) {
    return texture(iChannel0, vec2(float(index)/float(NUM), 0.0)).x;
}

float cubeCircle(vec3 point, float radius) {
    float c = pModPolar(point.xz, float(NUM));
    float index = mod(float(NUM)+c, float(NUM)/2.);
    
    vec3 p = point - vec3(radius, 0, 0);
    // Original frequency calculation - matches original shader
    float f = .5 * pow(getFreq(index), SCALE);
    float fd = 0.5;
    
    return fB(p, vec3(
        min(CUBESIZE.x, fd), 
        min(CUBESIZE.y + f, fd), 
        min(CUBESIZE.z, fd)
    ));
}

vec3 getMaterialColor(vec3 point) {
    float c = pModPolar(point.xz, float(NUM));
    float index = mod(float(NUM)+c, float(NUM)/2.);
    // Match the original power calculation
    return vec3(0.+pow(getFreq(index), .5));
}

vec3 hsv2rgb(vec3 c) {
    vec4 K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
    vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www);
    return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y);
}

float distFunc(vec3 point) {
    return cubeCircle(point, RADIUS);
}

float glow = 0.1;

// Boosted glow calculation for better visibility
float sceneSDF(vec3 p, vec3 o, bool glowadd) {
    vec3 q = p;
    float d = distFunc(q);
    
    if (glowadd) {
        // Original-style glow calculation with slight boost
        float interiorGrad = smoothstep(0.0, 0.01, d);
        float glowFactor = 0.00000025 / (0.0001 + d*d);
        glow += glowFactor * (0.8 + 0.2 * interiorGrad) * 2.0; // Added 2.0 multiplier for brightness
    }
    
    return d;
}

vec3 getNormal(vec3 pos) {
    const float h = 0.001;
    const vec2 k = vec2(1, -1);
    
    // Tetrahedron technique uses 4 samples instead of 6
    return normalize(k.xyy * sceneSDF(pos + k.xyy * h, vec3(0), false) +
                     k.yyx * sceneSDF(pos + k.yyx * h, vec3(0), false) +
                     k.yxy * sceneSDF(pos + k.yxy * h, vec3(0), false) +
                     k.xxx * sceneSDF(pos + k.xxx * h, vec3(0), false));
}

vec3 getNormal2(vec3 pos) {
    vec2 e = vec2(EPSILON, 0.0);
    
    return normalize(vec3(
        sceneSDF(pos + e.xyy, vec3(0), false) - sceneSDF(pos - e.xyy, vec3(0), false),
        sceneSDF(pos + e.yxy, vec3(0), false) - sceneSDF(pos - e.yxy, vec3(0), false),
        sceneSDF(pos + e.yyx, vec3(0), false) - sceneSDF(pos - e.yyx, vec3(0), false)
    ));
}

// Original-style ambient occlusion with optimized sample count
float ambientOcclusion(vec3 point, float delta) {
    vec3 normal = getNormal(point);
    float occ = 0.;
    
    // 5 samples is still good quality while faster than original 7
    for(float i = 1.; i < 2.; ++i) {
        occ += (.2/i) * (i * delta - distFunc(point + i * delta * normal));
    }
    
    return 1. - occ;
}

float InterleavedGradientNoise(vec2 position) {
    return fract(52.9829189 * fract(dot(position, vec2(0.06711056, 0.00583715))));
}

// Color balance with improved brightness
vec4 getShadeColor(vec2 uv, vec3 point, vec3 normal, vec3 camP, vec3 camDir) {
    float c = pModPolar(point.xz, float(NUM-1));
    float index = mod(float(NUM) + c, float(NUM)/2.);
   
    float freq =  .15 + getFreq(index);
    // Original color calculation with slight brightness boost
    vec4 col = vec4(hsv2rgb(vec3(c*0.0075, 1., .02 + clamp(pow(freq,5.5),.01,1.))), 1.);
    
    vec3 lightPosition = vec3(sinTime, 0., cosTime);
    
    // Original-style lighting parameters with brightness boost
    float materialShininess = 80.;
    vec4 materialSpecularColor = col * col * 1.7; // Added 1.5x specular boost
    vec4 surfaceColor = vec4(getMaterialColor(point) * 1.1, 1); // Added 1.2x material boost
    vec4 lightColor = col * 1.8; // Added 1.2x light boost
    
    vec3 surfaceToLight = normalize(lightPosition - point);
    vec3 surfaceToCamera = normalize(camP - point);
    
    // Match original ambient/diffuse balance with small boost
    vec4 ambientColor = surfaceColor * lightColor; // Boosted from 0.2 to 0.25
    
    float diffuseCoefficient = max(0., dot(normal, surfaceToLight));
    vec4 diffuseColor = diffuseCoefficient * surfaceColor * lightColor;
    
    vec4 specularColor = vec4(0);
    if(diffuseCoefficient > 0.0) {
        float specularCoefficient = pow(max(0.0, dot(surfaceToCamera, reflect(-surfaceToLight, normal))), materialShininess);
        specularColor = specularCoefficient * materialSpecularColor * lightColor;
    }
    
    float distanceToLight = length(lightPosition - point);
    float attenuation = 1.0 / (1.0 + lightAttenuation * distanceToLight * 0.8); // Reduced attenuation
    
    // Reduced AO impact for more brightness
    float ao = ambientOcclusion(point, 0.01); // Set minimum AO to 0.2
    
    // Match original mixing ratios
    vec4 outputColor = mix(mix(ambientColor, attenuation * diffuseColor, 0.5), specularColor, 0.5);
    // Less aggressive AO darkening
    outputColor *= 1.0 / pow(ao, 5.0); // Reduced from 10.0 to 7.0
    
    return outputColor; // Added 1.3x brightness multiplier
}

// Optimized raymarch that preserves visual quality with cos_angle
float raymarch(vec2 fragCoord, vec2 uv, in vec3 ro, in vec3 rd, out vec4 color) {
    vec3 light_pos = 20. * vec3(.5, .5, 2.);
    vec3 o = vec3(0, 0, 0.1 - .75 * abs(sin(iTime*.7)));
    
    color = vec4(0);
    float t = 0.0;
    float hit = 0.0;
    vec3 p;
    vec4 col = vec4(0);
    
    // Better balance for performance + quality
    const float maxIterations = MAX_ITER;
    
    for (float i = 0.; i < maxIterations; i += 1.0) {
        p = ro + rd * t;
        
        float d = sceneSDF(p, o, true);
        
        if (d < 0.001) {
            hit = 1.0;
            vec3 norm = getNormal(p);
            vec4 hitColor = getShadeColor(uv, p, norm, ro, rd);
            col = vec4(col.rgb + hitColor.rgb, glow*glow); 
            break;
        }
        
        // *** CRITICAL: Original cos_angle calculation restored ***
        vec3 norm = getNormal(p);
        vec3 to_light = normalize(light_pos - p);
        
        // Bilinear interpolation for cos_angle - key to visual quality
        vec2 frac_coord = fract(fragCoord.xy);
        float a = dot(normalize(norm + vec3(-0.01, -0.01, 0.0)), to_light);
        float b = dot(normalize(norm + vec3( 0.01, -0.01, 0.0)), to_light);
        float c = dot(normalize(norm + vec3(-0.01,  0.01, 0.0)), to_light);
        float e = dot(normalize(norm + vec3( 0.01,  0.01, 0.0)), to_light);
        float cos_angle = mix(
            mix(a, b, frac_coord.x),
            mix(c, e, frac_coord.x),
            frac_coord.y);
        cos_angle = mix(max(cos_angle, 1.0), hit * min(cos_angle, 0.5), 0.5);
        
        // Add noise to cos_angle
        cos_angle += InterleavedGradientNoise(fragCoord.xy * 0.5) * 0.05 - 0.025;
        
        // Step size with cos_angle as in original
        t += d * cos_angle;
        
        // Sample colors at reasonable distance
        if (d < 0.1) {
            vec4 newColor = getShadeColor(uv, p, norm, ro, rd);
            col = vec4(col.rgb + newColor.rgb * 0.25, glow);
        }
        
        if (t > maxT) {
            break;
        }
    }
    
    // Slight dithering to hide banding
    col.rgb += (0.4/255.0) * InterleavedGradientNoise(fragCoord.xy) - (0.2/255.0);
    
    color = vec4(col.rgb, hit);
    return t;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    sinTime = sin(iTime);
    cosTime = cos(iTime);
    
    glow = 0.0;
    
    vec2 uv = (fragCoord-iResolution.xy/2.)/iResolution.y*5.;
    
    float time = -0.2 * iTime*2.;
    float amp = 2.*PI;
    float scl = amp;
    float offx = -3.0;
    float offy = -0.1;
    vec2 m = iResolution.xy/2.;
        
     m = (iMouse.z == 0.0 || iMouse.w == 0.0) ? m : ((iMouse.z > 0.0 && iMouse.w > 0.0) ? abs(iMouse.zw) : iMouse.xy);
  vec2 mouse = m.xy/iResolution.xy + vec2(0,-0.2);
    
    vec3 ro = vec3(
        (amp+offx)*sin(time) + scl*(offx+2.+mouse.x)*cos(time), 
        scl*(offy+mouse.y), 
        1.+(amp+offx)*cos(time) - scl*(offx+2.+mouse.x)*sin(time)
    );
    
    mouse.x *= 20.;
    mouse.y *= 20.;
    
    vec3 target = vec3(0);
    mat3 cameraMatrix = setCamera(ro, target, -0.3+0.3*abs(sin(.5*time)));
    vec2 p = (-iResolution.xy + 2.*fragCoord.xy)/iResolution.y;
    
    vec3 rd = cameraMatrix * normalize(vec3(p.xy, 2.0));
    
    vec4 col = vec4(0);
    
    float t = raymarch(fragCoord, uv, ro, rd, col);
    
    // Enhanced post-processing with better bloom
    col.rgb += max(luma(col.rgb)-0.9, 0.0) * 1.0;
    
    // Final brightness boost
    col.rgb *= 1.5;
    
    fragColor = vec4(col.rgb, col.a);
}