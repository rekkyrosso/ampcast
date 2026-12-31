// https://www.shadertoy.com/view/4sVcz3
// Author: ocb
// Title: Phot'on stage

void mainImage( out vec4 O, in vec2 U )
{
    vec2 uv = U/R;
    vec3 col =  T1(uv).rgb + T2(uv).rgb;	// drawing lights and rays
    vec2 h = T0(vec2(0.)).xy;	// retrieving sensitivity and speed

    float size = smoothstep(-.15,-.12,-abs(uv.y-.75));	// drawing sliders
    float blu = (smoothstep(-.003,0.,-abs(uv.x-.05))
                +smoothstep(-.003,0.,-abs(uv.x-.08))
                )*size;
    
    col = mix(col,vec3(0.,0.,1.), blu);
    
    // drawing slider's level
    col += vec3(.2,.2,.5)
           *(.01/length(uv-vec2(.05,h.x))+.01/length(uv-vec2(.08,h.y)));
    
    O = vec4(col,1.0);
}