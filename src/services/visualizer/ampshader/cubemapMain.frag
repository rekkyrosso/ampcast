uniform vec4 unViewport;
uniform vec3 unCorners[5];
void mainCubemap(out vec4 c, in vec2 f, in vec3 ro, in vec3 rd);
out vec4 as_FragColor;
void main(void) {
    vec4 color = vec4(1e20);
    vec3 ro = unCorners[4];
    vec2 uv = (gl_FragCoord.xy - unViewport.xy) / unViewport.zw;
    vec3 rd = normalize(mix(mix(unCorners[0], unCorners[1], uv.x),
        mix(unCorners[3], unCorners[2], uv.x), uv.y) - ro);
    mainCubemap(color, gl_FragCoord.xy - unViewport.xy, ro, rd);
    as_FragColor = color;
}
