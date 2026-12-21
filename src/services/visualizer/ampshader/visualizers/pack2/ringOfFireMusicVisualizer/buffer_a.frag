// https://www.shadertoy.com/view/M33XRN
float random (vec2 st) {
    return fract(sin(dot(st.xy,vec2(12.9898,78.233)))*43758.5453123);
}

vec3 rain(vec2 fragCoord)
{
	fragCoord.x -= mod(fragCoord.x, 16.);
    //fragCoord.y -= mod(fragCoord.y, 16.);
    
    float offset=sin(fragCoord.x*15.);
    float speed=cos(fragCoord.x*3.)*.3+.12;
   
    float y = 5.*fract(fragCoord.y/iResolution.y + iTime*speed + offset);
    return vec3(random(vec2(offset)),random(vec2(offset)*y),random(vec2(offset)*speed)) / (y*5.);
}


#define BARS_COUNT 120
#define BAR_HEIGHT 0.7
#define BAR_SPACING_PERCENTAGE .302 // Normalized (0.0 = no spacing, 1.0 = full bar width)
#define BAR_COLOR vec3(1.0, 0.0, 1.0) // Color of the bars
#define BACKGROUND_COLOR vec3(0.0, 0.0, 0.0) // Color of the background
#define MIRROR_FLAG 1 // Set to 1 to mirror the waveform horizontally
#define ORIENTATION_FLAG 0 // Set to 1 to put bass on the right
#define CENTER_OVERLAP 0.008 // Control the overlap in the center
#define COLOR_POLARITY_FLAG 0 // Set to 1 to switch foreground and background colors
#define BASS_BALANCE 0.001 // Normalized (0.0 = favor highs, 1.0 = favor lows)
#define GRADIENT_FLAG 1 // Set to 1 to enable gradient, 0 to disable
#define GRADIENT_POLARITY_FLAG 0 // Set to 1 to invert gradient colors
#define GRADIENT_OFFSET 0.1 // Normalized (0.0 = start from background, 1.0 = start from bar color)
#define GRADIENT_MULTIPLIER 1. // Normalized (0.0 = low intensity, 1.0 = high intensity)
#define GRADIENT_CONTRAST .2 // Normalized (0.0 = no contrast, 1.0 = high contrast)
#define MIRROR_Y_BOTTOM_FLAG 1 // Set to 1 to mirror the bottom half to the top
#define MIRROR_Y_TOP_FLAG 1 // Set to 1 to mirror the top half to the bottom
#define LOUDNESS_EXPONENT 3.0 // Controls the exponential scaling of loudness

// Get the band value from the texture
float getBand(int index) {
    // Equal-loudness contour approximation
    float normIndex = float(index) / float(BARS_COUNT);
    float freq = pow(normIndex, mix(1.5, 0.5, BASS_BALANCE)); // Exaggerate emphasis based on BASS_BALANCE

    if (ORIENTATION_FLAG == 1) {
        freq = 1.0 - freq; // Flip bass to the right
    }

    return texture(iChannel0, vec2(freq, 0.0)).r;
}

// Function to get gradient color based on height and gradient parameters
vec3 getGradientColor(float t) {
    if (GRADIENT_FLAG == 1) {
        float dynamicOffset = GRADIENT_OFFSET;
        t = dynamicOffset + t * GRADIENT_MULTIPLIER;
        t = clamp(t, 0.0, 1.0);
        
        t = pow(t, mix(1.0, 3.0, GRADIENT_CONTRAST));
        
        vec3 color = mix(BACKGROUND_COLOR, BAR_COLOR, t);
        
        if (GRADIENT_POLARITY_FLAG == 1) {
            color = vec3(1.0) - color;
        }
        
        return color;
    } else {
        return BAR_COLOR;
    }
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord.xy / iResolution.xy;
    vec2 originalUv = uv;
    
    float totalBars = float(BARS_COUNT) * (MIRROR_FLAG == 1 ? 2.0 : 1.0);
    float barWidth = 1.0 / (totalBars + (totalBars - 1.0) * BAR_SPACING_PERCENTAGE); // Ensure float arithmetic
    float barSpacing = barWidth * BAR_SPACING_PERCENTAGE;
    
    vec3 color = BACKGROUND_COLOR;

    // Draw bars
    for (int i = 0; i < BARS_COUNT; i++) {
        float bandValue = getBand(i) * BAR_HEIGHT;

        // Apply exponential scaling to the band value
        bandValue = pow(bandValue, LOUDNESS_EXPONENT);

        float barX = (barWidth + barSpacing) * float(i);

        // Draw left side
        if (uv.x > barX && uv.x < barX + barWidth) {
            float barTop = 0.5 + bandValue / 2.0;
            float barBottom = 0.5 - bandValue / 2.0;

            if (uv.y > barBottom && uv.y < barTop) {
                float gradientFactor = (uv.y - barBottom) / (barTop - barBottom); // Calculate gradient factor based on height
                color = getGradientColor(gradientFactor); // Apply gradient color
            }
        }

        // Draw right side (mirror) with overlap
        if (MIRROR_FLAG == 1) {
            float overlap = CENTER_OVERLAP;
            barX = 1.0 - (barWidth + barSpacing) * float(i + 1) + overlap;

            if (uv.x > barX && uv.x < barX + barWidth) {
                float barTop = 0.5 + bandValue / 2.0;
                float barBottom = 0.5 - bandValue / 2.0;

                if (uv.y > barBottom && uv.y < barTop) {
                    float gradientFactor = (uv.y - barBottom) / (barTop - barBottom); // Calculate gradient factor based on height
                    color = getGradientColor(gradientFactor); // Apply gradient color
                }
            }
        }
    }

    // Apply post-process mirroring effects
    if (MIRROR_Y_BOTTOM_FLAG == 1) {
        uv.y = 1.0 - uv.y; // Mirror the bottom to the top
        vec3 mirrorColor = BACKGROUND_COLOR;

        // Draw bars again with mirrored coordinates
        for (int i = 0; i < BARS_COUNT; i++) {
            float bandValue = getBand(i) * BAR_HEIGHT;

            // Apply exponential scaling to the band value
            bandValue = pow(bandValue, LOUDNESS_EXPONENT);

            float barX = (barWidth + barSpacing) * float(i);

            // Draw left side
            if (uv.x > barX && uv.x < barX + barWidth) {
                float barTop = 0.5 + bandValue / 2.0;
                float barBottom = 0.5 - bandValue / 2.0;

                if (uv.y > barBottom && uv.y < barTop) {
                    float gradientFactor = (uv.y - barBottom) / (barTop - barBottom); // Calculate gradient factor based on height
                    mirrorColor = getGradientColor(gradientFactor); // Apply gradient color
                }
            }

            // Draw right side (mirror) with overlap
            if (MIRROR_FLAG == 1) {
                float overlap = CENTER_OVERLAP;
                barX = 1.0 - (barWidth + barSpacing) * float(i + 1) + overlap;

                if (uv.x > barX && uv.x < barX + barWidth) {
                    float barTop = 0.5 + bandValue / 2.0;
                    float barBottom = 0.5 - bandValue / 2.0;

                    if (uv.y > barBottom && uv.y < barTop) {
                        float gradientFactor = (uv.y - barBottom) / (barTop - barBottom); // Calculate gradient factor based on height
                        mirrorColor = getGradientColor(gradientFactor); // Apply gradient color
                    }
                }
            }
        }
        color = mix(color, mirrorColor, step(0.5, originalUv.y)); // Combine original and mirrored colors based on position
    }

    if (MIRROR_Y_TOP_FLAG == 1) {
        uv = originalUv;
        uv.y = 1.0 - uv.y; // Mirror the top to the bottom
        vec3 mirrorColor = BACKGROUND_COLOR;

        // Draw bars again with mirrored coordinates
        for (int i = 0; i < BARS_COUNT; i++) {
            float bandValue = getBand(i) * BAR_HEIGHT;

            // Apply exponential scaling to the band value
            bandValue = pow(bandValue, LOUDNESS_EXPONENT);

            float barX = (barWidth + barSpacing) * float(i);

            // Draw left side
            if (uv.x > barX && uv.x < barX + barWidth) {
                float barTop = 0.5 + bandValue / 2.0;
                float barBottom = 0.5 - bandValue / 2.0;

                if (uv.y > barBottom && uv.y < barTop) {
                    float gradientFactor = (uv.y - barBottom) / (barTop - barBottom); // Calculate gradient factor based on height
                    mirrorColor = getGradientColor(gradientFactor); // Apply gradient color
                }
            }

            // Draw right side (mirror) with overlap
            if (MIRROR_FLAG == 1) {
                float overlap = CENTER_OVERLAP;
                barX = 1.0 - (barWidth + barSpacing) * float(i + 1) + overlap;

                if (uv.x > barX && uv.x < barX + barWidth) {
                    float barTop = 0.5 + bandValue / 2.0;
                    float barBottom = 0.5 - bandValue / 2.0;

                    if (uv.y > barBottom && uv.y < barTop) {
                        float gradientFactor = (uv.y - barBottom) / (barTop - barBottom); // Calculate gradient factor based on height
                        mirrorColor = getGradientColor(gradientFactor); // Apply gradient color
                    }
                }
            }
        }
        color = mix(color, mirrorColor, step(originalUv.y, 0.5)); // Combine original and mirrored colors based on position
    }

    // Apply color polarity inversion
    if (COLOR_POLARITY_FLAG == 1) {
        color = vec3(1.0) - color;
    }
    vec3 vcol = rain(fragCoord);
    fragColor = vec4(color+vec3(0.2,0.4,0.7)*vcol, 1.0);
}
