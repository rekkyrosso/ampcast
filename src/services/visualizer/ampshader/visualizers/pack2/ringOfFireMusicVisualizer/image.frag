// https://www.shadertoy.com/view/M33XRN
// Fork of "Hyperspace Visualizer" by orblivius. https://shadertoy.com/view/l3V3D1
// 2024-06-18 08:21:46

// Hyperspace music visualizer
// by Orblivius

// Fork of "The Hole adventure" by vovach777. https://shadertoy.com/view/lXG3D1
// 2024-06-05 17:43:33


float map(float v, float v_min, float v_max, float out1, float out2)
{
    if ( v_max - v_min == 0. )
        return out2;
        
     return (clamp(v,v_min,v_max) - v_min) / (v_max - v_min) * (out2-out1)+out1;
}


void mainImage( out vec4 fragColor, in vec2 fragCoord )
{
    vec2  mouseCoord = iMouse.xy / iResolution.xy;
    float ar = iResolution.y / iResolution.x;
    vec2  rolling = vec2(sin(iTime), cos(iTime))*.5;
  
    vec2 uv = vec2( map(fragCoord.x,0., iResolution.x,-1.,1.),  map(fragCoord.y,0., iResolution.y,-ar,ar)    ) + rolling*0.25;
     vec2 uv2 = rotateUV(uv, iTime*0.03);
   float z = 2. / max(length(uv),0.1);
    float angle = map( atan(uv.y,uv.x), -PI, PI, 0., 1. );
      float angle2 = map( atan(uv2.y,uv2.x), -PI, PI, 0., 1. );
    float zmax =  map(rolling.x,-1.,1.,0.075,0.15);
    float fade = map(z,0.,  8.- .001*zmax , 1.0, 0.);
    
    vec3 color =  texture(iChannel0, vec2( angle2 +rolling.y*0.04, z * zmax)  ).rgb     * vec3(2.,.3,.7) ;
     vec3 color2 =  vec3( pow( texture(iChannel2, vec2( angle+0.5+rolling.y*0.04,z *  (zmax)  + iTime*0.1)  ).r*1.2 ,2.1)) * vec3(.8,.1,1.5);
   color2 =  hueShift(color2, .8); 
   color = hueShift(color, 5.5); color*= color; 
    
     fragColor = vec4( (color +  color2) * fade , 1.);
}