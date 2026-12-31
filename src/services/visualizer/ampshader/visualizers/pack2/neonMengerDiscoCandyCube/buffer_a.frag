// https://www.shadertoy.com/view/7cXyD2
// Forked from "neon menger cube" by nayk 
// https://www.shadertoy.com/view/scjSWz

const float maxRadius = 10.0; // max blur in pixels
const int samples = 4;

// Function to rotate hue of an RGB color
// rotation: angle in radians
vec3 rotateHue(vec3 rgb, float rotation)
{
    // The vector (1,1,1) normalized is used as the rotation axis
    vec3 k = vec3(0.57735, 0.57735, 0.57735);
    float cosAngle = cos(rotation);
    float sinAngle = sin(rotation);
    
    // Rodrigues' rotation formula for rotating a color vector around the white axis
    return rgb * cosAngle + cross(k, rgb) * sinAngle + k * dot(k, rgb) * (1.0 - cosAngle);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord)
{
    vec2 uv = fragCoord.xy / iResolution.xy;
    
    // Bilinear interpolation of blur strength
    float blur = 0.50;
    
    float radius = blur * maxRadius;
    
    vec3 col = vec3(0.0, 0.0, 0.0);
    float total = 0.0;
    
    for (int i = 0; i < samples; i++)
    {
        // Golden angle disc sampling
        float angle = float(i) * 2.39996323 + iTime;
        float r = sqrt(float(i) / float(samples)) * radius;
        
        // Calculate offset based on the resolution
        vec2 offset = vec2(cos(angle), sin(angle)) * r / iResolution.xy;
        
        float w = 1.0; // uniform weight
        
        // Sample the texture from iChannel0
        vec3 sampleColor = texture(iChannel0, uv + offset).rgb;
        sampleColor = rotateHue(sampleColor, -0.14);
        col += sampleColor * w;
        total += w;
    }
    
    // Calculate the average color from samples
    vec3 finalCol = col / total;
    
    // Rotate the hue slightly based on time
    // 0.50 * iTime provides a slow, steady rotation
    
    
    // Output the final pixel color
    fragColor = vec4(finalCol, 1.0);
}