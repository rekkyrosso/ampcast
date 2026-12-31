// https://www.shadertoy.com/view/sfBXDh
// forked from "neon menger cube" by nayk 
// https://www.shadertoy.com/view/scjSWz
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    // Base color
    vec3 col = texture(iChannel0, uv).rgb;
    
    // Simple 4-tap blur for "cheap" bloom
    vec3 blur = texture(iChannel0, uv + vec2(0.002, 0.002)).rgb;
    blur += texture(iChannel0, uv + vec2(-0.002, 0.002)).rgb;
    blur += texture(iChannel0, uv + vec2(0.002, -0.002)).rgb;
    blur += texture(iChannel0, uv + vec2(-0.002, -0.002)).rgb;
    blur *= .25;
    
    // Combine with the heavy bloom math
    vec3 finalCol = col + blur * 2.0;
    finalCol += pow(blur, vec3(3.0)) * 100.0; 

    fragColor = vec4(pow(finalCol, vec3(0.8)), 1.0);
}