// https://www.shadertoy.com/view/fXd3DN
/* Updated 2026-09-12 15:41
 * ============================================================================
 * SHADER: Mirror on the walls?
 * AUTHOR: dathor (https://www.shadertoy.com/user/dathor)
 * ----------------------------------------------------------------------------
 * DESCRIPTION:
 * A high-fidelity, audio-reactive journey inside an infinite 
 * mirror room. Specular slate cubes expand and pulse to the driving beat. 
 *
 * Technical Features:
 * - Pure physical reflections for an infinite room illusion
 * - Audio-reactive optical FOV pumping and geometric bass expansion
 * - 5-stage camera rig (Dutch angles, beat-snapping, vertigo drops)
 * - Volumetric neon lighting, soft shadows, and Ambient Occlusion
 * - Cinematic Post-Processing: Dynamic Auto-Focus DOF, 
 *   Cinemascope crop, and anamorphic Chromatic Aberration.
 * ----------------------------------------------------------------------------
 * AUDIO / PLAYBACK NOTE: 
 * Specially engineered for the included track "X'trackTure", though the dynamic 
 * onset detection adapts smoothly to function well with other tracks as well. 
 * Rewind or hit play upon loading—browsers disable audio without user input. 
 * (Ensure audio is bound to BUFFER A / iChannel1)
 * ============================================================================
 */

vec3 getScene(vec2 uv) {
    return texture(iChannel0, uv).rgb;
}

vec3 applyDOF(vec2 uv, vec2 res, float focusDist, float focusRangeNear, float focusRangeFar, float maxRadiusPx) {
    float depth = texture(iChannel0, uv).w;

    float coc = (depth < focusDist)
        ? clamp((focusDist - depth) / focusRangeNear, 0.0, 1.0)
        : clamp((depth - focusDist) / focusRangeFar, 0.0, 1.0);

    float radiusPx = coc * maxRadiusPx;

    if (radiusPx < 0.5) return getScene(uv);

    vec2 pxToUV = 1.0 / res;
    vec3 sum = vec3(0.0);
    float total = 0.0;

    const float GOLDEN_ANGLE = 2.39996; 
    const int SAMPLES = 48;

    for (int i = 0; i < SAMPLES; i++) {
        float t = float(i) + 0.5;
        float ang = t * GOLDEN_ANGLE;
        float r = radiusPx * sqrt(t / float(SAMPLES));

        vec2 offs = vec2(cos(ang), sin(ang)) * r * pxToUV;

        float sDepth = texture(iChannel0, uv + offs).w;
        float sCoc = (sDepth < focusDist)
            ? clamp((focusDist - sDepth) / focusRangeNear, 0.0, 1.0)
            : clamp((sDepth - focusDist) / focusRangeFar, 0.0, 1.0);
            
        float depthPenalty = (sDepth < depth + 1.0) ? 1.0 : 0.1;
        float w = mix(0.3, 1.0, sCoc) * depthPenalty;

        float shift = 0.002 * sCoc; 
        vec3 col;
        col.r = texture(iChannel0, uv + offs + vec2(shift, 0.0)).r;
        col.g = texture(iChannel0, uv + offs).g;
        col.b = texture(iChannel0, uv + offs - vec2(shift, 0.0)).b;

        sum += col * w;
        total += w;
    }
    return sum / total;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;

    float centerDepth = texture(iChannel0, vec2(0.5)).w;
    float focusDist   = min(centerDepth, 25.0);

    float focusRangeNear = 2.5;
    float focusRangeFar  = 7.0;  
    float maxRadiusPx    = 12.0;

    vec3 finalColor = applyDOF(uv, iResolution.xy, focusDist, focusRangeNear, focusRangeFar, maxRadiusPx);

    vec2 centered = uv - 0.5;
    finalColor *= 1.0 - 0.6 * dot(centered, centered);

    float currentAspect = iResolution.x / iResolution.y;
    float targetAspect = 2.35;
    float barHeight = max(0.0, (1.0 - (currentAspect / targetAspect)) * 0.5);
    float cinemascopeMask = step(barHeight, uv.y) * step(uv.y, 1.0 - barHeight);
    
    finalColor *= cinemascopeMask;

    fragColor = vec4(finalColor, 1.0);
}
