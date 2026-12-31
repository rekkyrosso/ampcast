// https://www.shadertoy.com/view/4sVcz3
// Propagate lights ray

// Increase speed range to slow down more the flux
// for fast computer.
#define SpdRange 40.

// Hash function is used for dithering
// to avoid banding
float H2 (in vec2 st) { 						
    return fract(sin(dot(st,vec2(12.9898,8.233))) * 43758.5453123);
}

void mainImage( out vec4 O, in vec2 U )
{
	vec2 uv = U/R;
	vec3  col = T0(uv).rgb;
    vec2 light = light(iTime);
    float spd = (.95-T2(vec2(0.)).y)*SpdRange;
    vec2  d = (.3*light-uv)/spd;
    float w = .98;
    vec2  s = uv+d*H2(uv*iTime);
    
    col += w*T1(s).rgb;
    
	O = vec4( col, 1.0 );
} 

