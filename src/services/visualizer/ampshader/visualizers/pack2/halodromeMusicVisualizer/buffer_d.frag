// https://www.shadertoy.com/view/l3dSRf
#define WEB 

#ifndef WEB
#define fft(x) iData[idx]/200.+iBeatAvg*iBeatDet
#define fft2(x)  iCaps[idx]/200.
#else
#define fft(x) texture(iChannel1, vec2(float(idx)/120.,0.0)).r
#define fft2(x) texture(iChannel1, vec2(float(idx)/120.,0.0)).r
#endif

vec4 rain(vec2 uv)
{
	int idx = int(uv.x*120.);  
    
    float speed = min(fft(idx),1.0);
   
    float y = mod(uv.y-1.+fft2(idx), 1.);
    return vec4(hueShift(vec3(.5,speed,speed)/(5.*y), -iTime*.2),1.);
}

float random (vec2 st) {
    return fract(sin(dot(st.xy,vec2(12.9898,78.233)))*43758.5453123);
}

vec3 rain2(vec2 fragCoord)
{
	fragCoord.x -= mod(fragCoord.x, 16.);
    fragCoord.y -= mod(fragCoord.y, 16.);
    
    float offset=sin(fragCoord.x*15.);
    float speed=cos(fragCoord.x*3.)*.3+.12;
   
    float y = 2.*fract(fragCoord.y/iResolution.y + iTime*speed + offset);
    return vec3(random(vec2(offset)),random(vec2(offset)*y),random(vec2(offset)*speed)) / (y*5.);
}

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 uv = fragCoord / iResolution.xy;
    vec4 d = texture(iChannel0, uv);
    if (fragCoord.y <= 2.) {
       fragColor = d; //vec4(0);
       return;
    } 
    vec4 vcol = rain(uv);
   
    fragColor = (d + vcol);
}