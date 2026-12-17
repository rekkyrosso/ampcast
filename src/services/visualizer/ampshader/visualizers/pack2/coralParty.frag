// https://www.shadertoy.com/view/7f3XWS
// Mute ONE of the audio in the buffers and start the shader from beginning, as it's in 
// sync with audio and has two audio inputs at the same time.
// this song doesnt have the right frequencies to trigger the 

// FORKed from "Deep Ocean Gyroid" by dathor
// https://www.shadertoy.com/view/sfdXR2

/*
 * ============================================================================
 * Title: Deep Ocean Gyroid/Corral 
 *
 * Note: This shader is based on prior work and an older gyroid geometry setup. 
 * I originally tried to create a more realistic coral structure first, but 
 * ultimately ended up going in this direction instead! Big thanks to msm01 
 * for kind of giving me the idea for this.
 * ============================================================================
*/

#define FXAA_SPAN_MAX 8.0
#define FXAA_REDUCE_MUL (1.0/8.0)
#define FXAA_REDUCE_MIN (1.0/128.0)

vec2 curveScreen(vec2 uv) {
    vec2 d = uv - 0.5;
    float r2 = dot(d, d);
    uv = 0.5 + d * (1.0 + r2 * (0.15 + r2 * 0.18));
    return uv;
}

vec3 fxaa(sampler2D tex, vec2 uv, vec2 res) {
    vec2 inverseVP = 1.0 / res;
    vec3 rgbNW = texture(tex, uv + vec2(-1.0, -1.0) * inverseVP).rgb;
    vec3 rgbNE = texture(tex, uv + vec2(1.0, -1.0) * inverseVP).rgb;
    vec3 rgbSW = texture(tex, uv + vec2(-1.0, 1.0) * inverseVP).rgb;
    vec3 rgbSE = texture(tex, uv + vec2(1.0, 1.0) * inverseVP).rgb;
    vec3 rgbM  = texture(tex, uv).rgb;
    
    vec3 luma = vec3(0.299, 0.587, 0.114);
    float lumaNW = dot(rgbNW, luma);
    float lumaNE = dot(rgbNE, luma);
    float lumaSW = dot(rgbSW, luma);
    float lumaSE = dot(rgbSE, luma);
    float lumaM  = dot(rgbM,  luma);
    
    float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));
    float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));
    
    vec2 dir;
    dir.x = -((lumaNW + lumaNE) - (lumaSW + lumaSE));
    dir.y =  ((lumaNW + lumaSW) - (lumaNE + lumaSE));
    
    float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * (0.25 * FXAA_REDUCE_MUL), FXAA_REDUCE_MIN);
    float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
    
    dir = min(vec2(FXAA_SPAN_MAX, FXAA_SPAN_MAX), 
          max(vec2(-FXAA_SPAN_MAX, -FXAA_SPAN_MAX), dir * rcpDirMin)) * inverseVP;
          
    vec3 rgbA = 0.5 * (
        texture(tex, uv + dir * (1.0 / 3.0 - 0.5)).rgb +
        texture(tex, uv + dir * (2.0 / 3.0 - 0.5)).rgb);
    vec3 rgbB = rgbA * 0.5 + 0.25 * (
        texture(tex, uv + dir * (0.0 / 3.0 - 0.5)).rgb +
        texture(tex, uv + dir * (3.0 / 3.0 - 0.5)).rgb);
        
    float lumaB = dot(rgbB, luma);
    if ((lumaB < lumaMin) || (lumaB > lumaMax)) {
        return rgbA;
    } else {
        return rgbB;
    }
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 rawUV = fragCoord / iResolution.xy;
    vec2 uv = curveScreen(rawUV);

    float colShift = 0.0018;        
    float vignetteStrength = 0.45;  
    
    vec2 dist = uv - 0.5;
    

    float r = fxaa(iChannel0, uv + dist * colShift, iResolution.xy).r;
    float g = fxaa(iChannel0, uv,                   iResolution.xy).g;
    float b = fxaa(iChannel0, uv - dist * colShift, iResolution.xy).b;
    vec3 col = vec3(r, g, b);
    
    col = pow(max(col, 0.0), vec3(2.2));
    col *= 1.08; 
    
    // Vignette
    float vignette = uv.x * uv.y * (1.0 - uv.x) * (1.0 - uv.y);
    vignette = clamp(pow(16.0 * vignette, 0.4), 0.0, 1.0);
    col *= mix(1.0 - vignetteStrength, 1.0, vignette); 
    
  
    vec2 edgeBlur = fwidth(uv) * 1.5; 
    float borderMask = smoothstep(0.0, edgeBlur.x, uv.x) * smoothstep(1.0, 1.0 - edgeBlur.x, uv.x) *
                       smoothstep(0.0, edgeBlur.y, uv.y) * smoothstep(1.0, 1.0 - edgeBlur.y, uv.y);
    
    col *= borderMask; 
    
   
    fragColor = vec4(pow(max(col, 0.0), vec3(0.4545)), 1.0);
}