// https://www.shadertoy.com/view/l3dSRf
// Fork of "Halodrome Music Visualizer" by orblivius. https://shadertoy.com/view/l3dSRf
// 2024-06-26 05:32:26

// Halodrome Music Visualizer 1.0
// hacked together by Orblivius

// GITHUB: https://github.com/mewza
// Email: orblivius@protonmail.com

// Inspirations & Sources: 
//
//   https://www.shadertoy.com/view/4djSRW 
//   https://www.shadertoy.com/view/4tyfWy
//   https://www.shadertoy.com/view/MfsSD2
//   https://www.shadertoy.com/view/lslyRn
//   https://www.shadertoy.com/view/lXG3D1
//   https://www.shadertoy.com/view/3tX3R4
//
//   (did I miss anyone? message me let me know)

vec3 aces_approx(vec3 v) {
  v = max(v, 0.0);
  v *= 0.6f;
  float a = 2.51f;
  float b = 0.03f;
  float c = 2.43f;
  float d = 0.59f;
  float e = 0.14f;
  return clamp((v*(a*v+b))/(v*(c*v+d)+e), 0.0f, 1.0f);
}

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
    vec2 uv2 = rotateUV(uv, -iTime*0.03);
    vec2 uv3 = rotateUV(uv, iTime*0.05+0.3);
    vec2 uv1 = rotateUV(uv, iTime*0.05);
    float z = 2. / max(length(uv),0.1);
   
    float angle1 = map( atan(uv1.y,uv1.x), -PI, PI, 0., 1. );
    float angle2 = map( atan(uv2.y,uv2.x), -PI, PI, 0., 1. );
    float angle3 = map( atan(uv3.y,uv3.x), -PI, PI, 0., 1. );
    float zmax =  map(rolling.x,-1.,1.,0.075,0.35);
    float fade = map(z,0.,  8.- .001*zmax , 1.0, 0.);
  
    vec4 color  = texture(iChannel0, vec2( angle1 +rolling.y * 0.04, (z - 2. - .5 * sin(iTime*.1)) * zmax)+0.2) * vec4(2.,.3,.7,1.);
    vec4 color1 = (fragCoord.y > 1.5) ? texture(iChannel1, vec2((angle3 +rolling.y*0.04), (z - 2. - .5*sin(iTime*.1)) * zmax)+0.2) * vec4(2.,.3,.7,1.) : vec4(0);
    vec4 color2 = texture(iChannel2, vec2( angle2 + 0.5 + rolling.y * 0.1, (z + .5*sin(iTime*.2+0.5)) * zmax ) +0.2 ) * vec4(.8,.1,1.5,1.); 

    color1.rgb = hueShift(color1.rgb, 2.2);
    color.rgb *= color.rgb;  color.rgb = hueShift(color.rgb, 5.5 + iTime * 0.1); 
    color1 *= color1;  

    vec3 tt3 = color.rgb; 
    float tt = min(max(max(tt3.r, tt3.g),tt3.b),1.);
    fragColor = vec4((color.rgb)* fade + (1.-tt)*(color1.rgb +color2.rgb ) * fade, 1.);
}