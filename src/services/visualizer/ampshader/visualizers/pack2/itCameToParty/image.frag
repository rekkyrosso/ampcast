// https://www.shadertoy.com/view/sctXDM
// Final pass: strong bloom with real Gaussian blur, plus audio band
// variables recovered from Buffer A's alpha corner pixels.
//
// Buffer A (the fractal) stores:
//   pixel (0,0).a = bass
//   pixel (0,1).a = mid
//   pixel (0,2).a = high
// and they are surfaced here as the variables bass, mid, high for use in
// this pass (the bloom pump below uses them, so delete/keep as you like).

#define BLOOM_THRESHOLD 0.37   // brightness cutoff for the glow
#define BLOOM_STRENGTH  2.35   // glow intensity
#define BLOOM_AUDIO     1.0    // 0 = audio ignored, 1 = bass/high pump the glow

// 5-tap Gaussian weights, normalized (sigma = 1).
const float GW[3] = float[3](0.26414, 0.22641, 0.14151);

// Bright part of the source (thresholded).
vec3 bright(vec2 uv) {
    return max(texture(iChannel0, uv).rgb - BLOOM_THRESHOLD, 0.0);
}

// One separable Gaussian scale over the bright areas (real blur, 5x5 taps).
vec3 blurScale(vec2 uv, float s) {
    vec2 o = s / iResolution.xy;
    vec3 acc = vec3(0.0);
    for (int j = -2; j <= 2; j++) {
        for (int i = -2; i <= 2; i++) {
            vec2 off = o * vec2(float(i), float(j));
            float w = GW[abs(i)] * GW[abs(j)];
            acc += bright(uv + off) * w;
        }
    }
    return acc;
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;

    // Audio bands from Buffer A's alpha corner pixels.
    float bass = texture(iChannel0, vec2(0.5 / iResolution.x, 0.5 / iResolution.y)).a;
    float mid  = texture(iChannel0, vec2(0.5 / iResolution.x, 1.5 / iResolution.y)).a;
    float high = texture(iChannel0, vec2(0.5 / iResolution.x, 2.5 / iResolution.y)).a;

    // Multi-scale bloom: a tight core plus wider halos, so bright things
    // genuinely glow instead of just looking brighter.
    vec3 glow = vec3(0.0);
    glow += blurScale(uv, 1.0)  * 1.00;
    glow += blurScale(uv, 4.0)  * 0.70;
    glow += blurScale(uv, 11.0) * 0.45;

    vec3 col = texture(iChannel0, uv).rgb;

    // Optional audio-reactive pump: bass and high swell the glow.
    float pump = 0.75 + 0.55 * bass + 0.35 * high;
    col += glow * BLOOM_STRENGTH * mix(1.0, pump, BLOOM_AUDIO);

    // Soft clip so the glow rolls off instead of hard-clipping.
    col = 1.0 - exp(-col);

    fragColor = vec4(col, 1.0);
}
