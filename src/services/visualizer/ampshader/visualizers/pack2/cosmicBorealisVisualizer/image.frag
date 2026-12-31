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

const mat4 bayerMatrix = mat4(
    0.0/16.0, 8.0/16.0, 2.0/16.0, 10.0/16.0,
    12.0/16.0, 4.0/16.0, 14.0/16.0, 6.0/16.0,
    3.0/16.0, 11.0/16.0, 1.0/16.0, 9.0/16.0,
    15.0/16.0, 7.0/16.0, 13.0/16.0, 5.0/16.0
);
void mainImage(out vec4 fragColor, in vec2 fragCoord)
{
     vec3 c = texture(iChannel0, fragCoord.xy/iResolution.xy).rgb;
     
    vec2 texelSize = 1.0 / iResolution.xy;
    
    // Mix stronger with blur
    
    int x = int(mod(fragCoord.x, 4.0));
    int y = int(mod(fragCoord.y, 4.0));
    float dither = bayerMatrix[x][y] / 16.0 - 0.5;

   c += vec3(dither * 0.05);
    
    vec3 blur = c;
    float total = 0.0;

    for(float i = -2.; i <= 2.; i++) {
        for(float j = -2.; j <= 2.; j++) {
            float weight = exp(-(i*i + j*j) * 0.25);
            vec2 offset = vec2(float(i), float(j)) * texelSize;
            blur += texture(iChannel0, fragCoord/iResolution.xy + offset).rgb * weight;
            total += weight;
        }
    }
    blur /= total;
    c = mix(c, blur, 0.5); // Increase blend amount
    vec4 A = texture(iChannel0, fragCoord.xy/iResolution.xy);
    vec4 B = texture(iChannel1, fragCoord.xy/iResolution.xy);
    vec4 C = texture(iChannel2, fragCoord.xy/iResolution.xy);

	fragColor = vec4(c.rgb+(1.-A.a)*(B.rgb), 1.);

}
