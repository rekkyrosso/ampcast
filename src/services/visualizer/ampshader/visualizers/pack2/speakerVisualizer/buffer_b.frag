// https://www.shadertoy.com/view/wsdXDN
#define FREQ_STEP (1.0 / 512.0)

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    vec2 uv = fragCoord / iResolution.xy;
    
    float freq = 0.0;
    for (float bandOffset = -FREQ_STEP * 3.0; bandOffset < FREQ_STEP * 3.1; bandOffset += FREQ_STEP)
    {
        freq += texture(iChannel0, vec2(bandOffset + uv.x, 0.0)).x;
    }
    freq /= 7.0;
    freq = freq;
    
    freq = freq * 0.5 + texture(iChannel1, vec2(uv.x, 0.0)).x * 0.5;
    
    float line = smoothstep(0.005, 0.0, abs((uv.y - mod(uv.y, FREQ_STEP)) - freq));
    
    fragColor = vec4(1.0, 0.0, 0.0, 0.0) * freq + vec4(0.0, 1.0, 0.0, 0.0) * line;
}