// https://www.shadertoy.com/view/fcSGDD
/*
MIT License (optional)
Copyright (c) 2026
*/

float band(float x){ return texture(iChannel0, vec2(clamp(x,0.0,1.0), 0.25)).x; }

vec3 pal(float t){
    return 0.5 + 0.5*cos(6.28318*(vec3(0.10, 0.38, 0.68) + t));
}

void mainImage(out vec4 fragColor, in vec2 fragCoord){
    vec2 uv = fragCoord / iResolution.xy;
    float t = iTime;

    vec2 grid = vec2(24.0, 14.0);
    vec2 g = uv * grid;
    vec2 id = floor(g);
    vec2 gv = fract(g) - 0.5;

    float fx = (id.x + 0.5) / grid.x;
    float a = band(pow(fx, 1.6));
    float yGate = step((id.y + 0.5) / grid.y, a * 1.25);

    float radius = 0.10 + 0.33*a*(0.7 + 0.3*sin(t*6.0 + id.x*0.5));
    float d = length(gv);
    float dotMask = smoothstep(radius, radius - 0.04, d);

    float twinkle = 0.6 + 0.4*sin(t*3.0 + id.x*0.7 + id.y*0.9);
    vec3 c = pal(0.02*t + fx*0.8 + id.y*0.03);

    vec3 col = vec3(0.01, 0.012, 0.02);
    col += dotMask * yGate * c * (0.25 + 1.6*a) * twinkle;

    fragColor = vec4(col, 1.0);
}
