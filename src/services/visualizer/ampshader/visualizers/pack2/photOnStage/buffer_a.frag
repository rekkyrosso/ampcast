// https://www.shadertoy.com/view/4sVcz3
// Mouse contrôle for sensitivity (h.x) and speed (h.y)

void mainImage( out vec4 O, in vec2 U )
{
    vec2 init = vec2(.75,.75);
    
    vec2 uv = U/R;
    vec2 m = iMouse.xy/R;
    float start = step(1.,float(iFrame));

    vec2 h = start*(T0(uv).rg-init)+init;
    
    float size = step(abs(m.y-.75),.15);
    h.x += (m.y-h.x)*step(abs(m.x-.05), .01 )*size;
	h.y += (m.y-h.y)*step(abs(m.x-.08), .01 )*size;
    
    O = vec4(h,0.,1.0);
}