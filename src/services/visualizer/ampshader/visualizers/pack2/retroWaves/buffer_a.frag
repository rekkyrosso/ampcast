// https://www.shadertoy.com/view/XsGBzK
void mainImage( out vec4 c, in vec2 p )
{
    p /= iResolution.xy ;
    
    float wave = texture(iChannel0, vec2(p.x, 1.0)).r;

    vec4 prev_col = texture(iChannel1, p);
    float dist = abs(p.y - wave);
    dist *= dist;
    
    /*
    c = vec4(clamp(.00075 / dist, 0., 1.));
	/*/
    c = prev_col*.75 + vec4(clamp(.0002 / dist, 0., 1.));
    c = clamp(c, vec4(0), vec4(1.5));
    //*/
}
