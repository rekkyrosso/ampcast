// https://www.shadertoy.com/view/4sVcz3
// create light rays
float H2 (in vec2 st) { 						
    return fract(sin(dot(st,vec2(12.9898,8.233))) * 43758.5453123);
}

void mainImage( out vec4 O, in vec2 U )
{
	vec2 uv = U/R;
	vec3 col = vec3(0.);
    vec2 light = light(iTime);
    vec2  d = (.3*light-uv)/32.;
    float w = .05;
    vec2  s = uv+d;
    for( int i=0; i<32; i++ )
    {
        col += w*T0(s).rgb;
        w *= .7;
        s += d;
    }
    
	O = vec4( col, 1.0 );
}
