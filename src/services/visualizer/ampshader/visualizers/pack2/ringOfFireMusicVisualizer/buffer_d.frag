// https://www.shadertoy.com/view/M33XRN
#define MOTION_BLUR 0.5

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec4 s = texture(iChannel0, uv);
    vec4 d = texture(iChannel1, uv);
    fragColor = vec4(s.rgb*MOTION_BLUR,s.a) + vec4((d.rgb),d.a) * MOTION_BLUR;
}