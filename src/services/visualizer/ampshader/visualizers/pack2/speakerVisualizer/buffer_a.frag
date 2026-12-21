// https://www.shadertoy.com/view/wsdXDN
#define FREQ_STEP (1.0 / 512.0)

void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    vec2 uv = fragCoord / iResolution.xy;
    uv.x = uv.x * uv.x;
    float freq = 0.0;
    for (float bandOffset = -FREQ_STEP * 3.0; bandOffset < FREQ_STEP * 3.1; bandOffset += FREQ_STEP)
    {
        freq += texture(iChannel1, vec2(bandOffset + uv.x, 0.0)).x;
    }
    freq /= 7.0;
    freq = freq * freq;
    
    //for better preview xD
    if (iResolution.x < 419.0) freq = smoothstep(0.0, 0.6, freq);
    
    fragColor = vec4(1.0, 0.0, 0.0, 0.0) * freq;
}