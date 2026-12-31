// https://www.shadertoy.com/view/4sVcz3
// create the lights grid depending on sensitivity

vec2 grid(in vec2 uv, in float x){ uv *= x; return uv - .5*sin(uv);}
vec2 edge(in vec2 x){ return abs(fract(x)-.5);}

void mainImage( out vec4 O, in vec2 U )
{
	vec2 uv = U / R;
    
    float svty = 2.*T2(vec2(0.)).x-1.; // sensitivity from buff A
    
    // get music signal on 2 freq. (15 and 400)
    float amp = texelFetch(iChannel1,ivec2(15,0),0).x +texelFetch(iChannel1,ivec2(400,0),0).x;

    float t=iTime*.01;
    
    // create grid (3 grids intersecting)
    vec2 a = grid(uv,10.), b = grid(uv,25.), c = grid(uv,50.);
    // move grid
    vec2 p = floor(a)/10.+t, q = floor(b)/25.+.7*t, s = floor(c)/50.+1.3*t;
    
    // find grid edge to decrease lights on border
    vec2 bp = ( edge(a) + edge(b) + edge(c) )/1.5;
    bp*=bp*bp;
    
    vec4 tex = .8*T0(p)+.6*T0(q)+.4*T0(s); 
    tex -= .2*(bp.x+bp.y);  // decreasing light
    tex *= 2.*smoothstep(1.6-svty*amp,1.8,tex.r)*tex;

	O = tex;
} 
